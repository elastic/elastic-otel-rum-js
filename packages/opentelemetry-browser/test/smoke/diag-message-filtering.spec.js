/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from './test-utils';

/** Kept in sync with {@link ../../lib/logging.js} filtered upstream diag warns. */
const MISSING_EXPORT_URL_WARNS = [
    'Export configuration URL is missing. Configured processors should handle LogRecord exports.',
    'Export configuration URL is missing. Configured processors should handle Span exports.',
];

test('should not print diag warnings about missing export URLs for logs and traces', async ({
    page,
}) => {
    const collector = createCollector(page);
    /** @type {string[]} */
    const messages = [];
    // EDOT routes `diag.warn` through `console.error`, not `console.warn`.
    page.on('console', (msg) => messages.push(msg.text()));

    await page.goto('/fixtures/use-navigation-timing.html?sync=true');
    // @ts-expect-error - set by the injected snippet
    await page.waitForFunction(() => globalThis.edotBrowser);

    // Wait until both SDKs export so `startTracesSdk` and `startLogsSdk` have run.
    await Promise.all([collector.getSpans(), collector.getLogs()]);

    for (const warn of MISSING_EXPORT_URL_WARNS) {
        expect(messages.filter((m) => m.includes(warn))).toStrictEqual([]);
    }
});
