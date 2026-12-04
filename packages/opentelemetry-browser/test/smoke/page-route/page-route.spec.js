/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from '../test-utils';

const FIXTURE = '/fixtures/use-navigation-timing.html';

test('should add url.template to spans and logs', async ({page}) => {
    const collector = createCollector(page);
    page.route('**/api/items/*', (route) =>
        route.fulfill({status: 200, contentType: 'text/plain', body: 'ok'})
    );

    await page.goto(`${FIXTURE}?sync=true`);
    // get the origin from the page for assertions
    const origin = await page.evaluate(() => {
        const url = new URL(window.location.href);
        url.pathname = '';
        url.search = '';
        return url.href.replace(/\/$/, '');
    });
    // Soft navigation with the route inferred from the URL
    await page.evaluate(() => history.pushState({}, '', '/product/123'));
    // Route set by the application wins until the path changes
    await page.evaluate(async () => {
        // @ts-expect-error - global property set by the start method
        globalThis.edotBrowser.setPageRoute('/product/:productId');
        history.replaceState({}, '', '/product/123?tab=reviews');
        await fetch('/api/items/1');
        history.pushState({}, '', '/cart');
    });

    const logs = await collector.getLogs();
    const navigations = logs.filter(
        (l) => l.eventName === 'browser.navigation'
    );
    expect(
        navigations.map((l) => [
            l.attributes['url.full'],
            l.attributes['url.template'],
        ])
    ).toStrictEqual([
        [`${origin}${FIXTURE}?sync=true`, FIXTURE],
        [`${origin}/product/123`, '/product/{id}'],
        [`${origin}/product/123?tab=reviews`, '/product/:productId'],
        [`${origin}/cart`, '/cart'],
    ]);
    for (const log of logs) {
        // Resource timings describe a request, like client spans
        if (log.eventName === 'browser.resource_timing') {
            expect(log.attributes['url.template']).toBeUndefined();
        } else {
            expect(log.attributes['url.template']).toBeDefined();
        }
    }

    const spans = await collector.getSpans();
    const fetchSpan = spans.find(
        (s) => s.scope.name === '@opentelemetry/browser-instrumentation/fetch'
    );
    // On client spans `url.template` is the template of the request URL
    expect(fetchSpan).toBeDefined();
    expect(fetchSpan?.attributes['url.template']).toBeUndefined();
});

test('should only expose startBrowserSdk as a global', async ({page}) => {
    await page.goto(`${FIXTURE}?sync=true`);
    expect(
        await page.evaluate(() => [
            typeof startBrowserSdk,
            // @ts-expect-error - type not defined
            typeof setPageRoute,
            // @ts-expect-error - type not defined
            typeof inferPageRoute,
        ])
    ).toStrictEqual(['function', 'undefined', 'undefined']);
});

test('should ignore page routes set on a SDK that did not start', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(`${FIXTURE}?sync=true`);
    await page.evaluate(() => {
        // Already started, so this returns the no-op SDK
        globalThis.startBrowserSdk({}).setPageRoute('/ignored');
        // A query change would keep a route that was set
        history.replaceState({}, '', '?tab=reviews');
    });

    const navigations = (await collector.getLogs()).filter(
        (l) => l.eventName === 'browser.navigation'
    );
    expect(navigations.length).toStrictEqual(2);
    expect(navigations[1].attributes['url.template']).toStrictEqual(
        '/fixtures/use-navigation-timing.html'
    );
});

test('should not infer url.template when page-route.resolver is false', async ({
    page,
}) => {
    const collector = createCollector(page);
    const config = encodeURIComponent(
        JSON.stringify({'page-route': {resolver: false}})
    );

    await page.goto(`${FIXTURE}?sync=true&config=${config}`);
    await page.evaluate(() => history.pushState({}, '', '/product/123'));

    const navigations = (await collector.getLogs()).filter(
        (l) => l.eventName === 'browser.navigation'
    );
    expect(navigations.length).toStrictEqual(2);
    for (const log of navigations) {
        expect(log.attributes['url.template']).toBeUndefined();
    }
});

test('should warn about an invalid page-route.resolver value', async ({
    page,
}) => {
    /** @type {string[]} */
    const messages = [];
    // EDOT's logger prints warnings with `console.error`
    page.on('console', (msg) => messages.push(msg.text()));
    const config = encodeURIComponent(
        JSON.stringify({'page-route': {resolver: 'nope'}})
    );
    await page.goto(`${FIXTURE}?config=${config}`);

    await expect
        .poll(() =>
            messages.some((m) => m.includes('Invalid "page-route.resolver"'))
        )
        .toBe(true);
});
