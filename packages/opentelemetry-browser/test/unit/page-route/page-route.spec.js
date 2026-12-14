/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {SpanKind} from '@opentelemetry/api';

import {
    normalizePageRouteConfig,
    resolvePageRouteResolver,
} from '../../../lib/page-route/config.js';
import {
    inferPageRoute,
    PageRouteManager,
} from '../../../lib/page-route/manager.js';
import {
    PageRouteLogRecordProcessor,
    PageRouteSpanProcessor,
} from '../../../lib/page-route/processors.js';

/** @param {string} href */
function setup(href) {
    const page = {href};
    /** @type {string[]} */
    const resolved = [];
    const manager = new PageRouteManager({getHref: () => page.href});
    /** @param {URL} url */
    const resolver = (url) => {
        resolved.push(url.href);
        const match = url.pathname.match(/^\/product\/[^/]+$/);
        return match ? '/product/{id}' : undefined;
    };
    return {page, manager, resolved, resolver};
}

/** @param {Record<string, unknown>} [attributes] */
function createSignal(attributes = {}) {
    return {
        attributes,
        /** @param {string} key @param {string} value */
        setAttribute(key, value) {
            this.attributes[key] = value;
        },
    };
}

/** @type {Array<[string, string]>} */
const inferPageRouteCases = [
    ['https://shop.test/', '/'],
    ['https://shop.test/product/123?ref=ad', '/product/{id}'],
    ['https://shop.test/product/456', '/product/{id}'],
    [
        'https://shop.test/orders/0f8fad5b-d9cb-469f-a165-70867728950e/items/2',
        '/orders/{id}/items/{id}',
    ],
    ['https://shop.test/u/507f1f77bcf86cd799439011', '/u/{id}'],
    ['https://shop.test/u/01ARZ3NDEKTSV4RRFFQ69G5FAV', '/u/{id}'],
    ['https://shop.test/blog/2024-recap', '/blog/2024-recap'],
    ['https://shop.test/v2/products', '/v2/products'],
    ['https://shop.test/deadbeefdeadbeef', '/deadbeefdeadbeef'],
    ['https://shop.test/docs/#install', '/docs/'],
    ['https://shop.test/#/cart/42?step=2', '/#/cart/{id}'],
    ['https://shop.test/app/#!/cart/42', '/app/#!/cart/{id}'],
];

for (const [href, expected] of inferPageRouteCases) {
    test(`inferPageRoute - ${href}`, () => {
        assert.strictEqual(inferPageRoute(new URL(href)), expected);
        assert.strictEqual(inferPageRoute(href), expected);
    });
}

test('inferPageRoute - invalid URL', () => {
    assert.strictEqual(inferPageRoute('not a URL'), undefined);
});

test('normalizePageRouteConfig - rejects arrays', () => {
    assert.deepStrictEqual(normalizePageRouteConfig([]), {});
    assert.deepStrictEqual(normalizePageRouteConfig([{resolver: false}]), {});
});

test('resolvePageRouteResolver', () => {
    /** @param {URL} url */
    const resolver = (url) => url.pathname;

    assert.strictEqual(resolvePageRouteResolver(undefined), inferPageRoute);
    assert.strictEqual(resolvePageRouteResolver([]), inferPageRoute);
    assert.strictEqual(resolvePageRouteResolver({}), inferPageRoute);
    assert.strictEqual(resolvePageRouteResolver({resolver}), resolver);
    assert.strictEqual(resolvePageRouteResolver({resolver: false}), undefined);
    assert.strictEqual(
        // @ts-expect-error - testing invalid input
        resolvePageRouteResolver({resolver: '/cart'}),
        inferPageRoute
    );
    assert.strictEqual(
        // @ts-expect-error - testing invalid input
        resolvePageRouteResolver({resolver: true}),
        inferPageRoute
    );
});

test('PageRouteManager - returns undefined without resolver or route', () => {
    const {manager} = setup('https://shop.test/product/1');
    assert.strictEqual(manager.getRoute(), undefined);
});

test('PageRouteManager - resolves once per URL', () => {
    const {page, manager, resolved, resolver} = setup(
        'https://shop.test/product/1'
    );
    manager.setResolver(resolver);

    assert.strictEqual(manager.getRoute(), '/product/{id}');
    assert.strictEqual(manager.getRoute(), '/product/{id}');
    assert.deepStrictEqual(resolved, ['https://shop.test/product/1']);

    page.href = 'https://shop.test/cart';
    assert.strictEqual(manager.getRoute(), undefined);
    page.href = 'https://shop.test/product/2';
    assert.strictEqual(manager.getRoute(), '/product/{id}');
    assert.deepStrictEqual(resolved, [
        'https://shop.test/product/1',
        'https://shop.test/cart',
        'https://shop.test/product/2',
    ]);
});

test('PageRouteManager - passes inferPageRoute to the resolver as fallback', () => {
    const {page, manager} = setup('https://shop.test/blog/my-post');
    manager.setResolver((url, infer) =>
        url.pathname.startsWith('/blog/') ? '/blog/{slug}' : infer(url)
    );

    assert.strictEqual(manager.getRoute(), '/blog/{slug}');
    page.href = 'https://shop.test/product/42?ref=ad';
    assert.strictEqual(manager.getRoute(), '/product/{id}');
});

test('PageRouteManager - ignores invalid resolvers and results', () => {
    const {manager} = setup('https://shop.test/product/1');

    // @ts-expect-error - testing invalid output
    manager.setResolver(() => 42);
    assert.strictEqual(manager.getRoute(), undefined);

    manager.setResolver(() => '');
    assert.strictEqual(manager.getRoute(), undefined);

    manager.setResolver(() => {
        throw new Error('boom');
    });
    assert.strictEqual(manager.getRoute(), undefined);
});

test('PageRouteManager - set route wins over the resolver', () => {
    const {manager, resolver} = setup('https://shop.test/product/1');
    manager.setResolver(resolver);
    manager.setRoute('/product/:productId');
    assert.strictEqual(manager.getRoute(), '/product/:productId');
    assert.strictEqual(manager.getRoute(), '/product/:productId');

    manager.setRoute(undefined);
    assert.strictEqual(manager.getRoute(), '/product/{id}');
});

test('PageRouteManager - set route survives query and anchor changes', () => {
    const {page, manager} = setup('https://shop.test/search');
    manager.setRoute('/search');

    page.href = 'https://shop.test/search?q=shoes';
    assert.strictEqual(manager.getRoute(), '/search');
    page.href = 'https://shop.test/search?q=shoes#results';
    assert.strictEqual(manager.getRoute(), '/search');
});

test('PageRouteManager - set route is dropped when the page changes', () => {
    const {page, manager, resolver} = setup('https://shop.test/cart');
    manager.setResolver(resolver);
    manager.setRoute('/cart');

    page.href = 'https://shop.test/product/1';
    assert.strictEqual(manager.getRoute(), '/product/{id}');

    // going back does not restore it
    page.href = 'https://shop.test/cart';
    assert.strictEqual(manager.getRoute(), undefined);
});

test('PageRouteManager - set route is dropped when the hash route changes', () => {
    const {page, manager} = setup('https://shop.test/#/cart');
    manager.setRoute('/#/cart');

    page.href = 'https://shop.test/#/cart?step=2';
    assert.strictEqual(manager.getRoute(), '/#/cart');
    page.href = 'https://shop.test/#/product/1';
    assert.strictEqual(manager.getRoute(), undefined);
});

test('PageRouteManager - ignores invalid routes', () => {
    const {manager} = setup('https://shop.test/cart');
    manager.setRoute('/cart');

    // @ts-expect-error - testing invalid input
    manager.setRoute(42);
    assert.strictEqual(manager.getRoute(), '/cart');

    manager.setRoute('');
    assert.strictEqual(manager.getRoute(), undefined);
});

test('processors add url.template', () => {
    const {manager} = setup('https://shop.test/cart');
    const spanProcessor = new PageRouteSpanProcessor({manager});
    const logProcessor = new PageRouteLogRecordProcessor({manager});

    /** @param {ReturnType<typeof createSignal>} signal */
    const process = (signal) => {
        spanProcessor.onStart(signal);
        logProcessor.onEmit(signal);
        return signal.attributes;
    };

    assert.deepStrictEqual(process(createSignal()), {});

    manager.setRoute('/cart');
    assert.deepStrictEqual(process(createSignal()), {'url.template': '/cart'});
    assert.deepStrictEqual(
        process(createSignal({'url.template': '/api/items/{id}'})),
        {'url.template': '/api/items/{id}'}
    );
});

test('log processor skips resource timings', () => {
    const {manager} = setup('https://shop.test/cart');
    manager.setRoute('/cart');
    const processor = new PageRouteLogRecordProcessor({manager});

    const timing = {...createSignal(), eventName: 'browser.resource_timing'};
    processor.onEmit(timing);
    assert.deepStrictEqual(timing.attributes, {});

    const vital = {...createSignal(), eventName: 'browser.web_vital'};
    processor.onEmit(vital);
    assert.deepStrictEqual(vital.attributes, {'url.template': '/cart'});
});

test('span processor skips client spans', () => {
    const {manager} = setup('https://shop.test/cart');
    manager.setRoute('/cart');
    const processor = new PageRouteSpanProcessor({manager});

    const client = {...createSignal(), kind: SpanKind.CLIENT};
    processor.onStart(client);
    assert.deepStrictEqual(client.attributes, {});

    const internal = {...createSignal(), kind: SpanKind.INTERNAL};
    processor.onStart(internal);
    assert.deepStrictEqual(internal.attributes, {'url.template': '/cart'});
});
