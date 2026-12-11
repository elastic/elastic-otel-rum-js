/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from './test-utils';

const FIXTURE = '/fixtures/use-navigation-timing.html';
const MANUAL_FIXTURE = '/fixtures/use-manual-instrumentation.html';

test('should add session attributes to logs and emit session.start', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);

    const [start, ...logs] = await collector.getLogs();

    expect(start.eventName).toEqual('session.start');
    expect(start.attributes['session.previous_id']).toBeUndefined();

    const sessionId = start.attributes['session.id'];
    const tabId = start.attributes['browser.tab.id'];
    expect(sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(tabId).toMatch(/^[0-9a-f-]{36}$/);
    expect(logs[0].attributes['session.id']).toStrictEqual(sessionId);
    expect(logs[0].attributes['browser.tab.id']).toStrictEqual(tabId);
    for (const log of logs) {
        expect(log.attributes['session.id']).toStrictEqual(sessionId);
        expect(log.attributes['browser.tab.id']).toStrictEqual(tabId);
        expect(log.resource.attributes['session.id']).toBeUndefined();
    }
});

test('should keep session and tab ids across reloads and share session between tabs', async ({
    context,
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);

    const [, first] = await collector.getLogs();

    collector.clear();
    await page.reload();
    const reloaded = await collector.getLogs();
    expect(reloaded[0].attributes['session.id']).toStrictEqual(
        first.attributes['session.id']
    );
    expect(reloaded[0].attributes['browser.tab.id']).toStrictEqual(
        first.attributes['browser.tab.id']
    );
    expect(reloaded.some((l) => l.eventName === 'session.start')).toBe(false);

    const otherPage = await context.newPage();
    const otherCollector = createCollector(otherPage);
    await otherPage.goto(FIXTURE);
    const [other] = await otherCollector.getLogs();
    expect(other.attributes['session.id']).toStrictEqual(
        first.attributes['session.id']
    );
    expect(other.attributes['browser.tab.id']).not.toStrictEqual(
        first.attributes['browser.tab.id']
    );
});

test('should stamp a growing session.sequence on spans and logs', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(MANUAL_FIXTURE);
    await page.click('#span');
    await page.click('#log');

    const logs = await collector.getLogs();
    const spans = await collector.getSpans();
    const first = [...logs, ...spans].map(
        (r) => r.attributes['session.sequence']
    );
    expect(logs.length).toBeGreaterThan(0);
    expect(spans.length).toBeGreaterThan(0);
    // One counter per session, so values never repeat across signals
    expect(new Set(first).size).toStrictEqual(first.length);
    for (const value of first) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThan(0);
    }

    collector.clear();
    await page.reload();
    await page.click('#log');
    const reloaded = (await collector.getLogs()).map(
        (l) => l.attributes['session.sequence']
    );
    // Same session after a reload: the counter continues
    expect(reloaded.length).toBeGreaterThan(0);
    expect(Math.min(...reloaded)).toBeGreaterThan(Math.max(...first));
});

test('should rotate the session after 30 minutes of inactivity', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.clock.install();
    await page.goto(FIXTURE);

    await page.click('body > h1');
    await page.clock.fastForward('29:00');
    await page.click('body > h1');
    await page.clock.fastForward('31:00');
    await page.click('body > h1');

    const {clicks, starts} = await getClickLogs(collector, 3);
    const [first, active, idle] = clicks.map((l) => l.attributes);

    expect(active['session.id']).toStrictEqual(first['session.id']);
    expect(idle['session.id']).not.toStrictEqual(first['session.id']);
    expect(idle['session.previous_id']).toStrictEqual(first['session.id']);
    expect(idle['browser.tab.id']).toStrictEqual(first['browser.tab.id']);

    expect(starts.length).toStrictEqual(2);
    expect(starts[1].attributes['session.id']).toStrictEqual(
        idle['session.id']
    );
    expect(starts[1].attributes['session.previous_id']).toStrictEqual(
        first['session.id']
    );
});

test('should rotate an active session after 4 hours', async ({page}) => {
    const collector = createCollector(page);
    await page.clock.install();
    await page.goto(FIXTURE);

    // Activity every 25 minutes keeps the session alive until it reaches 4h
    for (let i = 0; i < 10; i++) {
        await page.click('body > h1');
        await page.clock.fastForward('25:00');
    }
    await page.click('body > h1');

    const {clicks} = await getClickLogs(collector, 11);
    const ids = clicks.map((l) => l.attributes['session.id']);
    const firstId = ids[0];

    expect(ids.slice(0, 10).every((id) => id === firstId)).toBe(true);
    expect(ids[10]).not.toStrictEqual(firstId);
    expect(clicks[10].attributes['session.previous_id']).toStrictEqual(firstId);
});

test('should not let telemetry extend the session', async ({page}) => {
    const collector = createCollector(page);
    await page.clock.install();
    await page.goto(FIXTURE);

    await page.click('body > h1');
    await page.clock.fastForward('29:00');
    // Produces fetch spans and logs but is not user activity
    await page.evaluate(() => fetch('/').then((r) => r.text()));
    await page.clock.fastForward('29:00');
    await page.click('body > h1');

    const {clicks} = await getClickLogs(collector, 2);
    expect(clicks[1].attributes['session.id']).not.toStrictEqual(
        clicks[0].attributes['session.id']
    );
});

test('should extend the session on user activity without telemetry', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.clock.install();
    await page.goto(FIXTURE);

    await page.click('body > h1');
    await page.clock.fastForward('29:00');
    await page.keyboard.press('a');
    await page.clock.fastForward('29:00');
    await page.click('body > h1');

    const {clicks} = await getClickLogs(collector, 2);
    expect(clicks[1].attributes['session.id']).toStrictEqual(
        clicks[0].attributes['session.id']
    );
});

test('should use the configured activity events', async ({page}) => {
    const collector = createCollector(page);
    const config = encodeURIComponent(
        JSON.stringify({session: {activityEvents: ['keydown']}})
    );
    await page.clock.install();
    await page.goto(`${FIXTURE}?config=${config}`);

    await page.click('body > h1');
    await page.clock.fastForward('29:00');
    // pointerdown is not in the configured events so this click can't extend
    await page.click('body > h1');
    await page.clock.fastForward('29:00');
    await page.click('body > h1');

    const {clicks} = await getClickLogs(collector, 3);
    expect(clicks[1].attributes['session.id']).toStrictEqual(
        clicks[0].attributes['session.id']
    );
    expect(clicks[2].attributes['session.id']).not.toStrictEqual(
        clicks[0].attributes['session.id']
    );
});

test('should not tag telemetry produced after the session expired', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.clock.install();
    await page.goto(FIXTURE);

    await page.click('body > h1');
    await page.clock.fastForward('31:00');
    await page.evaluate(() => fetch('/').then((r) => r.text()));

    const spans = await collector.getSpans();
    const [fetchSpan] = spans.filter(
        (s) => s.scope.name === '@opentelemetry/browser-instrumentation/fetch'
    );
    expect(fetchSpan.attributes['session.id']).toBeUndefined();
    expect(fetchSpan.attributes['session.previous_id']).toBeUndefined();
    expect(fetchSpan.attributes['browser.tab.id']).toBeDefined();

    // The next user interaction starts a new session
    await page.click('body > h1');
    const {clicks} = await getClickLogs(collector, 2);
    expect(clicks[1].attributes['session.id']).toBeDefined();
    expect(clicks[1].attributes['session.previous_id']).toStrictEqual(
        clicks[0].attributes['session.id']
    );
});

test('should ignore synthetic events as user activity', async ({page}) => {
    const collector = createCollector(page);
    await page.clock.install();
    await page.goto(FIXTURE);

    await page.click('body > h1');
    await page.clock.fastForward('29:00');
    await page.evaluate(() =>
        window.dispatchEvent(new KeyboardEvent('keydown', {key: 'a'}))
    );
    await page.clock.fastForward('29:00');
    await page.click('body > h1');

    const {clicks} = await getClickLogs(collector, 2);
    expect(clicks[1].attributes['session.id']).not.toStrictEqual(
        clicks[0].attributes['session.id']
    );
});

test('should notify session observers when the session ends and starts', async ({
    page,
}) => {
    await page.clock.install();
    await page.goto(FIXTURE);

    const initial = await page.evaluate(() =>
        // @ts-expect-error - set by the injected snippet
        globalThis.edotBrowser.getSession()
    );
    await page.evaluate(() => {
        // @ts-expect-error - test globals
        globalThis.sessionEvents = [];
        // @ts-expect-error - set by the injected snippet
        globalThis.edotBrowser.observe('session:start', (s, p) =>
            // @ts-expect-error - set by the injected snippet
            globalThis.sessionEvents.push(['started', s, p])
        );
        // @ts-expect-error - set by the injected snippet
        globalThis.edotBrowser.observe('session:end', (s) =>
            // @ts-expect-error - set by the injected snippet
            globalThis.sessionEvents.push(['ended', s])
        );
    });

    // The expiry timer reports the end without any telemetry or interaction
    await page.clock.fastForward('31:00');
    // @ts-expect-error - test globals
    let events = await page.evaluate(() => globalThis.sessionEvents);
    // @ts-expect-error - implicit any
    expect(events.map((e) => e[0])).toStrictEqual(['ended']);
    expect(events[0][1].id).toStrictEqual(initial.id);
    expect(
        await page.evaluate(() =>
            // @ts-expect-error - set by the injected snippet
            globalThis.edotBrowser.getSession()
        )
    ).toBeUndefined();

    await page.click('body > h1');
    // @ts-expect-error - test globals
    events = await page.evaluate(() => globalThis.sessionEvents);
    // @ts-expect-error - implicit any
    expect(events.map((e) => e[0])).toStrictEqual(['ended', 'started']);
    expect(events[1][1].id).not.toStrictEqual(initial.id);
    expect(events[1][1].previousId).toStrictEqual(initial.id);
    expect(events[1][2].id).toStrictEqual(initial.id);
});

test('should keep an active session alive while the tab is visible again', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.clock.install();
    await page.goto(FIXTURE);

    await page.click('body > h1');
    await page.clock.fastForward('29:00');
    await page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange'))
    );
    await page.clock.fastForward('29:00');
    await page.click('body > h1');

    const {clicks} = await getClickLogs(collector, 2);
    expect(clicks[1].attributes['session.id']).toStrictEqual(
        clicks[0].attributes['session.id']
    );
});

test('should not export logs/traces for non sampled sessions', async ({
    page,
}) => {
    const collector = createCollector(page);
    const config = encodeURIComponent(
        JSON.stringify({session: {sampleRate: 0}})
    );
    await page.goto(`${MANUAL_FIXTURE}?config=${config}`);

    // Perform some actions that trigger the manual instrumentations
    // - span
    await page.click('#span');
    await page.waitForFunction(
        () => document.getElementById('status')?.innerText === 'finished'
    );
    // - log
    await page.click('#log');

    let span, logs;
    const results = await Promise.allSettled([
        collector.getSpans(),
        collector.getLogs(),
    ]);

    // No spans or logs, collector throws for both
    for (const res of results) {
        expect(res.status).toEqual('rejected');
    }
});

test('should stop tracking the session on shutdown', async ({page}) => {
    await page.clock.install();
    await page.goto(FIXTURE);

    await page.evaluate(async () => {
        // @ts-expect-error - test globals
        globalThis.sessionEvents = [];
        // @ts-expect-error - set by the injected snippet
        globalThis.edotBrowser.observe('session:start', () =>
            // @ts-expect-error - set by the injected snippet
            globalThis.sessionEvents.push('started')
        );
        // @ts-expect-error - set by the injected snippet
        globalThis.edotBrowser.observe('session:end', () =>
            // @ts-expect-error - set by the injected snippet
            globalThis.sessionEvents.push('ended')
        );
        // @ts-expect-error - set by the injected snippet
        await globalThis.edotBrowser.shutdown();
    });

    // Neither the expiry timer nor user activity reach the session anymore
    await page.clock.fastForward('31:00');
    await page.click('body > h1');
    // @ts-expect-error - test globals
    expect(await page.evaluate(() => globalThis.sessionEvents)).toStrictEqual(
        []
    );
});

test('should expose a no-op session API when the SDK does not start', async ({
    page,
}) => {
    const config = encodeURIComponent(JSON.stringify({disabled: true}));
    await page.goto(`${FIXTURE}?config=${config}`);

    const result = await page.evaluate(() => {
        // @ts-expect-error - set by the injected snippet
        const sdk = globalThis.edotBrowser;
        const unsubscribe = sdk.observe('session:start', () => {});
        unsubscribe();
        sdk.endSession();
        return {
            session: sdk.getSession(),
            unsubscribe: typeof unsubscribe,
        };
    });
    expect(result).toStrictEqual({session: undefined, unsubscribe: 'function'});
});

test('should not print instrumentation details to the console', async ({
    page,
}) => {
    /** @type {string[]} */
    const messages = [];
    page.on('console', (msg) => messages.push(msg.text()));
    await page.goto(FIXTURE);

    expect(messages.filter((m) => m.startsWith('instr'))).toStrictEqual([]);
});

test('should start with a null session config', async ({page}) => {
    const collector = createCollector(page);
    const config = encodeURIComponent(JSON.stringify({session: null}));
    await page.goto(`${FIXTURE}?config=${config}`);

    const logs = await collector.getLogs();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].attributes['session.id']).toMatch(/^[0-9a-f-]{36}$/);
});

test('should renew the session on a click right after the max duration ended it', async ({
    page,
}) => {
    const collector = createCollector(page);
    const config = encodeURIComponent(
        JSON.stringify({session: {maxDuration: 1800}})
    );
    await page.clock.install();
    await page.goto(`${FIXTURE}?config=${config}`);

    // activity processed 3s before the max duration, which ends the session
    await page.clock.fastForward('29:57');
    await page.click('body > h1');
    await page.clock.fastForward('00:04');
    await page.click('body > h1');

    const {clicks} = await getClickLogs(collector, 2);
    expect(clicks[0].attributes['session.id']).toBeDefined();
    expect(clicks[1].attributes['session.id']).toBeDefined();
    expect(clicks[1].attributes['session.id']).not.toStrictEqual(
        clicks[0].attributes['session.id']
    );
});

test('should not notify observers after shutdown when another tab rotates the session', async ({
    page,
}) => {
    await page.clock.install();
    await page.goto(FIXTURE);

    const events = await page.evaluate(async () => {
        /** @type {string[]} */
        const seen = [];
        // @ts-expect-error - set by the injected snippet
        const {observe, getSession, shutdown} = globalThis.edotBrowser;
        observe('session:start', () => seen.push('started'));
        observe('session:end', () => seen.push('ended'));
        await shutdown();

        // what another tab rotating the session leaves in the shared storage
        localStorage.setItem(
            'elastic_otel_browser.session',
            JSON.stringify({
                id: crypto.randomUUID(),
                startTimestamp: Date.now(),
                lastActivityTimestamp: Date.now(),
            })
        );
        const after = getSession();
        return {seen, after};
    });

    expect(events.seen).toStrictEqual([]);
    expect(events.after).toBeUndefined();
});

test('should not start a session from telemetry after the storage was cleared', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);
    await collector.getLogs();

    collector.clear();
    await page.evaluate(() => {
        localStorage.clear();
        return fetch('/').then((r) => r.text());
    });

    const spans = await collector.getSpans();
    const [fetchSpan] = spans.filter(
        (s) => s.scope.name === '@opentelemetry/browser-instrumentation/fetch'
    );
    expect(fetchSpan.attributes['session.id']).toBeUndefined();
    expect(fetchSpan.attributes['browser.tab.id']).toBeDefined();
    expect(
        await page.evaluate(() =>
            localStorage.getItem('elastic_otel_browser.session')
        )
    ).toBeNull();
});

test('should replace a session dated in the future without spinning on timers', async ({
    page,
}) => {
    const collector = createCollector(page);
    const planted = {
        id: '00000000-0000-4000-8000-000000000000',
        startTimestamp: Date.now() + 40 * 24 * 60 * 60 * 1000,
        lastActivityTimestamp: Date.now() + 40 * 24 * 60 * 60 * 1000,
    };
    await page.addInitScript((session) => {
        localStorage.setItem(
            'elastic_otel_browser.session',
            JSON.stringify(session)
        );
        // @ts-expect-error - test globals
        globalThis.sessionReads = 0;
        const getItem = Storage.prototype.getItem;
        Storage.prototype.getItem = function (key) {
            if (key === 'elastic_otel_browser.session') {
                // @ts-expect-error - test globals
                globalThis.sessionReads++;
            }
            return getItem.call(this, key);
        };
    }, planted);
    await page.goto(FIXTURE);

    const logs = await collector.getLogs();
    await page.waitForTimeout(500);
    // @ts-expect-error - test globals
    const reads = await page.evaluate(() => globalThis.sessionReads);

    expect.soft(reads).toBeLessThan(50);
    expect.soft(logs[0].attributes['session.id']).not.toStrictEqual(planted.id);
});

test('should end the session from the API until the next user interaction', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);
    const [initialStart] = (await collector.getLogs()).filter(
        (l) => l.eventName === 'session.start'
    );
    const initialId = initialStart.attributes['session.id'];

    collector.clear();
    const ended = await page.evaluate(() => {
        /** @type {string[]} */
        const events = [];
        // @ts-expect-error - set by the injected snippet
        const sdk = globalThis.edotBrowser;
        sdk.observe('session:end', (/** @type {any} */ s) => events.push(s.id));
        sdk.endSession();
        return fetch('/')
            .then((r) => r.text())
            .then(() => ({events, session: sdk.getSession()}));
    });
    expect(ended.events).toStrictEqual([initialId]);
    expect(ended.session).toBeUndefined();

    const spans = await collector.getSpans();
    const [fetchSpan] = spans.filter(
        (s) => s.scope.name === '@opentelemetry/browser-instrumentation/fetch'
    );
    expect(fetchSpan.attributes['session.id']).toBeUndefined();

    collector.clear();
    await page.click('body > h1');
    const {clicks, starts} = await getClickLogs(collector, 1);
    expect(starts.length).toStrictEqual(1);
    expect(starts[0].attributes['session.id']).not.toStrictEqual(initialId);
    expect(starts[0].attributes['session.previous_id']).toStrictEqual(
        initialId
    );
    expect(clicks[0].attributes['session.id']).toStrictEqual(
        starts[0].attributes['session.id']
    );
});

test('should export traces and logs when web storage is unavailable', async ({
    page,
}) => {
    await blockWebStorage(page);
    const collector = createCollector(page);
    await page.goto(MANUAL_FIXTURE);

    await page.click('#span');
    await page.waitForFunction(
        () => document.getElementById('status')?.innerText === 'finished'
    );
    await page.click('#log');

    const [spans, logs] = await Promise.all([
        collector.getSpans(),
        collector.getLogs(),
    ]);

    expect(spans.some((s) => s.name === 'manual Span')).toBe(true);
    expect(logs.some((l) => l.eventName === 'manual Log')).toBe(true);

    for (const span of spans) {
        expect(span.attributes['session.id']).toBeUndefined();
    }
    for (const log of logs) {
        expect(log.attributes['session.id']).toBeUndefined();
    }
});

// -- Helpers

/**
 * Simulates browsers where web storage is unavailable (for example private mode).
 * @param {import('@playwright/test').Page} page
 */
function blockWebStorage(page) {
    return page.addInitScript(() => {
        const block = () => {
            throw new DOMException(
                'The operation is insecure.',
                'SecurityError'
            );
        };
        for (const name of ['localStorage', 'sessionStorage']) {
            Object.defineProperty(window, name, {
                get: block,
                configurable: true,
            });
        }
    });
}

/**
 * Waits until all expected click logs are exported since fast-forwarding
 * the clock can split them across export batches.
 * @param {import('./test-utils').Collector} collector
 * @param {number} expected
 */
async function getClickLogs(collector, expected) {
    /** @type {import('./test-utils').CollectedLog[]} */
    let logs = [];
    await expect
        .poll(async () => {
            logs = await collector.getLogs();
            return logs.filter(
                (l) => l.eventName === 'browser.user_action.click'
            ).length;
        })
        .toBe(expected);
    return {
        clicks: logs.filter((l) => l.eventName === 'browser.user_action.click'),
        starts: logs.filter((l) => l.eventName === 'session.start'),
    };
}
