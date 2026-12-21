/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from '../test-utils';

const FIXTURE = '/fixtures/use-replay.html';
const REPLAY_SCOPE = '@elastic/opentelemetry-browser/replay';
const NAVIGATION_TIMING_SCOPE =
    '@opentelemetry/browser-instrumentation/navigation-timing';

/**
 * @param {import('../test-utils').CollectedLog[]} logs
 */
function replayLogs(logs) {
    return logs.filter((l) => l.scope?.name === REPLAY_SCOPE);
}

/**
 * @param {import('../test-utils').CollectedLog[]} logs
 */
function navigationTimingLogs(logs) {
    return logs.filter((l) => l.scope?.name === NAVIGATION_TIMING_SCOPE);
}

/**
 * @param {import('../test-utils').CollectedLog[]} logs
 */
function telemetryLogs(logs) {
    return logs.filter((l) => l.scope?.name !== REPLAY_SCOPE);
}

test('replay and telemetry logs use separate export pipelines for session.sequence', async ({
    page,
}) => {
    const collector = createCollector(page);
    const config = encodeURIComponent(
        JSON.stringify({
            replay: {enabled: true},
            session: {sampleRate: 1},
        })
    );
    await page.goto(`${FIXTURE}?config=${config}&bundle=replay&sync=true`);
    // @ts-expect-error - set by the injected snippet
    await page.waitForFunction(() => globalThis.edotBrowser);
    await page.click('#tap');

    const logs = await collector.getLogs();
    const replay = replayLogs(logs);
    const navigationTiming = navigationTimingLogs(logs);
    const telemetry = telemetryLogs(logs);

    expect(replay.length).toBeGreaterThan(0);
    expect(navigationTiming.length).toBeGreaterThan(0);
    expect(
        navigationTiming.some(
            (l) => l.eventName === 'browser.navigation_timing'
        )
    ).toBe(true);

    for (const log of replay) {
        expect(log.attributes['session.id']).toMatch(/^[0-9a-f-]{36}$/);
        expect(log.attributes['session.sequence']).toBeUndefined();
    }

    for (const log of telemetry) {
        expect(log.attributes['session.sequence']).toEqual(expect.any(Number));
        expect(log.attributes['session.sequence']).toBeGreaterThan(0);
        expect(Number.isInteger(log.attributes['session.sequence'])).toBe(true);
    }
});

test('core bundle with replay config uses a single telemetry pipeline for session.sequence', async ({
    page,
}) => {
    const collector = createCollector(page);
    const config = encodeURIComponent(
        JSON.stringify({
            replay: {enabled: true},
            session: {sampleRate: 1},
        })
    );
    await page.goto(`${FIXTURE}?config=${config}&bundle=core&sync=true`);
    // @ts-expect-error - set by the injected snippet
    await page.waitForFunction(() => globalThis.edotBrowser);
    await page.click('#tap');

    const logs = await collector.getLogs();
    const replay = replayLogs(logs);
    const navigationTiming = navigationTimingLogs(logs);
    const telemetry = telemetryLogs(logs);

    expect(replay).toHaveLength(0);
    expect(navigationTiming.length).toBeGreaterThan(0);
    expect(
        navigationTiming.some(
            (l) => l.eventName === 'browser.navigation_timing'
        )
    ).toBe(true);

    for (const log of telemetry) {
        expect(log.attributes['session.id']).toMatch(/^[0-9a-f-]{36}$/);
        expect(log.attributes['session.sequence']).toEqual(expect.any(Number));
        expect(log.attributes['session.sequence']).toBeGreaterThan(0);
        expect(Number.isInteger(log.attributes['session.sequence'])).toBe(true);
    }
});
