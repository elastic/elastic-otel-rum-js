/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from '../test-utils';

const REPLAY_REQUIRES_BUNDLE_MSG =
    'Session replay is enabled but the replay bundle is not loaded';

const FIXTURE = '/fixtures/use-replay.html';
const REPLAY_SCOPE = '@elastic/opentelemetry-browser/replay';
const EVENT_REPLAY_START = 'elastic.replay.start';
const EVENT_REPLAY_EVENT = 'elastic.replay.event';

/**
 * @param {import('@playwright/test').Page} page
 * @param {Record<string, unknown>} [config]
 * @param {'core' | 'replay'} [bundle]
 */
async function open(page, config = {}, bundle = 'core') {
    const collector = createCollector(page);
    const query = encodeURIComponent(JSON.stringify(config));
    await page.goto(`${FIXTURE}?config=${query}&bundle=${bundle}&sync=true`);
    // @ts-expect-error - set by the injected snippet
    await page.waitForFunction(() => globalThis.edotBrowser);
    return collector;
}

/**
 * @param {import('../test-utils').CollectedLog[]} logs
 */
function replayLogs(logs) {
    return logs.filter((l) => l.scope?.name === REPLAY_SCOPE);
}

/** @param {{url: string; data: unknown}[]} requests */
function requestsWithReplayPayload(requests) {
    return requests.filter(
        (req) =>
            req.url.includes('/v1/logs') &&
            JSON.stringify(req.data).includes(REPLAY_SCOPE)
    );
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {'hidden' | 'visible'} visibilityState
 */
async function emitDocumentVisibility(page, visibilityState) {
    await page.evaluate((state) => {
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            writable: true,
            value: state,
        });
        document.dispatchEvent(new Event('visibilitychange'));
    }, visibilityState);
}

/** @param {import('@playwright/test').Page} page */
async function flushLogExportBatch(page) {
    await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', {
            value: 'hidden',
            configurable: true,
        });
        document.dispatchEvent(new Event('visibilitychange'));
        Object.defineProperty(document, 'visibilityState', {
            value: 'visible',
            configurable: true,
        });
    });
}

/**
 * DOM updates that rrweb would record when capture is running.
 * @param {import('@playwright/test').Page} page
 * @param {string} label
 */
async function mutateReplaySurface(page, label) {
    await page.evaluate((text) => {
        // @ts-expect-error - element in fixture
        document.getElementById('title').textContent = text;
        // @ts-expect-error - element in fixture
        document.getElementById('status').textContent = text;
        let node = document.getElementById('replay-mutator');
        if (!node) {
            node = document.createElement('div');
            node.id = 'replay-mutator';
            document.body.appendChild(node);
        }
        node.textContent = text;
    }, label);
}

test('replay bundle exports replay start and events with session attributes', async ({
    page,
}) => {
    const collector = await open(
        page,
        {
            replay: {enabled: true, privacy: {maskAllInputs: true}},
            session: {sampleRate: 1},
        },
        'replay'
    );

    await page.click('#tap');
    const logs = await collector.getLogs();
    const replay = replayLogs(logs);

    expect(replay.length).toBeGreaterThan(0);
    expect(replay.some((l) => l.eventName === EVENT_REPLAY_START)).toBe(true);
    expect(replay.some((l) => l.eventName === EVENT_REPLAY_EVENT)).toBe(true);

    const event = replay.find((l) => l.eventName === EVENT_REPLAY_EVENT);
    expect(event).toBeDefined();
    expect(event?.attributes['session.id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(event?.attributes['browser.tab.id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(event?.attributes['elastic.replay.sequence']).toBeGreaterThanOrEqual(
        0
    );
    expect(event?.attributes['elastic.replay.segment.id']).toMatch(
        /^[0-9a-f-]{36}$/
    );

    const start = replay.find((l) => l.eventName === EVENT_REPLAY_START);
    expect(start?.attributes['elastic.replay.format']).toBe('rrweb/2');
    expect(start?.attributes['elastic.replay.trigger']).toBe('sampled');
});

test('replay pauses when tab is hidden and resumes after visible user interaction', async ({
    page,
}) => {
    const collector = await open(
        page,
        {
            replay: {enabled: true},
            session: {sampleRate: 1},
        },
        'replay'
    );

    await page.click('#tap');
    const initial = replayLogs(await collector.getLogs());
    expect(initial.length).toBeGreaterThan(0);
    expect(initial.some((l) => l.eventName === EVENT_REPLAY_EVENT)).toBe(true);

    collector.clear();
    await emitDocumentVisibility(page, 'hidden');
    await mutateReplaySurface(page, `hidden-${Date.now()}`);
    await emitDocumentVisibility(page, 'visible');
    await mutateReplaySurface(page, `visible-${Date.now()}`);

    await flushLogExportBatch(page);
    // Default log export interval is 5s; wait for a batch after flush.
    await page.waitForTimeout(7500);
    expect(requestsWithReplayPayload(collector.getRequests())).toHaveLength(0);

    collector.clear();
    await page.click('#tap');
    await expect
        .poll(
            async () =>
                replayLogs(await collector.getLogs({flush: true})).length,
            {timeout: 15_000}
        )
        .toBeGreaterThan(0);
});

test('core bundle with replay enabled does not export replay logs', async ({
    page,
}) => {
    /** @type {string[]} */
    const consoleMessages = [];
    page.on('console', (msg) => consoleMessages.push(msg.text()));

    const collector = await open(page, {
        replay: {enabled: true},
        session: {sampleRate: 1},
    });
    await page.click('#tap');
    const logs = await collector.getLogs();
    expect(replayLogs(logs)).toHaveLength(0);
    expect(
        consoleMessages.some((m) => m.includes(REPLAY_REQUIRES_BUNDLE_MSG))
    ).toBe(true);
});
