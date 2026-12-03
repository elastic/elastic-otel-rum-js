/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from './test-utils';

test.use({
    screen: {width: 1920, height: 1080},
    viewport: {width: 800, height: 600},
    deviceScaleFactor: 2,
});

for (const collectScreenSize of [undefined, true, false]) {
    test(`exports screen and viewport dimensions on every log and span (collectScreenSize=${collectScreenSize})`, async ({
        page,
    }) => {
        const collector = createCollector(page);
        const config = encodeURIComponent(JSON.stringify({collectScreenSize}));
        await page.goto(
            `/fixtures/use-navigation-timing.html?sync=true&config=${config}`
        );

        const logs = await collector.getLogs();
        const spans = await collector.getSpans();
        expect(logs.some((log) => log.eventName === 'browser.navigation')).toBe(
            true
        );
        expect(
            logs.some((log) => log.eventName === 'browser.navigation_timing')
        ).toBe(true);
        expect(spans.length).toBeGreaterThan(0);

        for (const record of [...logs, ...spans]) {
            // Dimensions change during a session, so they are never resource attributes.
            const resource = record.resource.attributes;
            expect(resource['browser.screen.width']).toBeUndefined();
            expect(resource['browser.screen.height']).toBeUndefined();
            expect(resource['browser.viewport.width']).toBeUndefined();
            expect(resource['browser.viewport.height']).toBeUndefined();

            if (collectScreenSize === false) {
                expect(
                    record.attributes['browser.screen.width']
                ).toBeUndefined();
                expect(
                    record.attributes['browser.screen.height']
                ).toBeUndefined();
            } else {
                expect(record.attributes).toMatchObject({
                    'browser.screen.width': 1920,
                    'browser.screen.height': 1080,
                });
            }
            expect(record.attributes).toMatchObject({
                'browser.viewport.width': 800,
                'browser.viewport.height': 600,
            });
        }
    });
}

test('later SPA navigation captures the resized viewport without changing the screen', async ({
    page,
}) => {
    const collector = createCollector(page);
    // Playwright's viewport resize also resets its emulated screen dimensions.
    // Keep the display fixed to model resizing a window on the same monitor.
    await page.addInitScript(() => {
        Object.defineProperty(window.screen, 'width', {
            value: 1920,
            configurable: true,
        });
        Object.defineProperty(window.screen, 'height', {
            value: 1080,
            configurable: true,
        });
    });
    await page.goto('/fixtures/use-navigation-timing.html?sync=true');
    await page.setViewportSize({width: 600, height: 800});
    await page.evaluate(() => history.pushState({}, '', '/resized'));

    const logs = await collector.getLogs();
    const navigations = logs.filter(
        (log) => log.eventName === 'browser.navigation'
    );
    expect(navigations).toHaveLength(2);
    expect(navigations[0].attributes).toMatchObject({
        'browser.viewport.width': 800,
        'browser.viewport.height': 600,
    });
    expect(navigations[1].attributes).toMatchObject({
        'browser.viewport.width': 600,
        'browser.viewport.height': 800,
    });
    for (const record of navigations) {
        expect(record.attributes).toMatchObject({
            'browser.screen.width': 1920,
            'browser.screen.height': 1080,
        });
    }
});

test('later SPA navigation captures a changed screen without rewriting earlier events', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto('/fixtures/use-navigation-timing.html?sync=true');
    await page.evaluate(() => {
        Object.defineProperty(window.screen, 'width', {
            value: 1080,
            configurable: true,
        });
        Object.defineProperty(window.screen, 'height', {
            value: 1920,
            configurable: true,
        });
        history.pushState({}, '', '/rotated');
    });
    const navigations = (await collector.getLogs()).filter(
        (log) => log.eventName === 'browser.navigation'
    );
    expect(navigations).toHaveLength(2);
    expect(navigations[0].attributes).toMatchObject({
        'browser.screen.width': 1920,
        'browser.screen.height': 1080,
    });
    expect(navigations[1].attributes).toMatchObject({
        'browser.screen.width': 1080,
        'browser.screen.height': 1920,
    });
});
