/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from './test-utils';

const FIXTURE = '/fixtures/use-preexisting-api.html';

test('should not route EDOT telemetry through logger or tracer providers set before SDK load', async ({
    page,
}) => {
    const collector = createCollector(page);

    const config = encodeURIComponent(
        JSON.stringify({session: {sampleRate: 1}})
    );
    await page.goto(`${FIXTURE}?sync=true&config=${config}`);
    // @ts-expect-error - set by the injected snippet
    await page.waitForFunction(() => globalThis.edotBrowser !== undefined);

    await page.evaluate(() => {
        // @ts-expect-error - set by the injected snippet
        globalThis.edotBrowser.addAction('smoke.isolation.check');
    });

    const logs = await collector.getLogs({flush: true});
    const spans = await collector.getSpans({flush: true});

    // Assert EDOT does not use global providers
    expect(logs.some((log) => log.eventName === 'session.start')).toBe(true);
    expect(
        logs.some((log) => log.eventName === 'action.smoke.isolation.check')
    ).toBe(true);
    expect(spans.length).toBeGreaterThan(0);

    expect(await getPreexistingLoggerRecords(page)).toHaveLength(0);
    expect(await getPreexistingSpans(page)).toHaveLength(0);

    // Now assert global providers work
    collector.clear();
    await page.evaluate(() => {
        globalThis.OTEL_API.getLogger('test').emit({eventName: 'test'});
        globalThis.OTEL_API.getTracer('test').startSpan('test').end();
    });
    expect(await getPreexistingLoggerRecords(page)).toHaveLength(1);
    expect(await getPreexistingSpans(page)).toHaveLength(1);
});

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<any[]>}
 */
async function getPreexistingLoggerRecords(page) {
    return page.evaluate(
        // @ts-ignore
        () => /** @type {any[]} */ (globalThis.__preexistingLoggerRecords ?? [])
    );
}

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<any[]>}
 */
async function getPreexistingSpans(page) {
    return page.evaluate(
        // @ts-ignore
        () => /** @type {any[]} */ (globalThis.__preexistingSpans ?? [])
    );
}
