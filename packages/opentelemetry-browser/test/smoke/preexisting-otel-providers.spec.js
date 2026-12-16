/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {
    createCollector,
    getPreexistingLoggerRecords,
    getPreexistingSpans,
    installPreexistingOtelProviders,
} from './test-utils';

const FIXTURE = '/fixtures/use-navigation-timing.html';

test('should not route EDOT telemetry through logger or tracer providers set before SDK load', async ({
    page,
}) => {
    const collector = createCollector(page);
    await installPreexistingOtelProviders(page);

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

    expect(logs.some((log) => log.eventName === 'session.start')).toBe(true);
    expect(
        logs.some((log) => log.eventName === 'action.smoke.isolation.check')
    ).toBe(true);
    expect(spans.length).toBeGreaterThan(0);

    expect(await getPreexistingLoggerRecords(page)).toHaveLength(0);
    expect(await getPreexistingSpans(page)).toHaveLength(0);
});
