/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {pageRouteFeature} from '../../../lib/page-route/feature.js';
import {mockFeatureRuntime} from '../sdk-feature-test-utils.js';
import {
    PageRouteLogRecordProcessor,
    PageRouteSpanProcessor,
} from '../../../lib/page-route/processors.js';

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

test('createPageRouteFeature - exposes page route trace and log components', (t) => {
    const feature = pageRouteFeature.create(
        pageRouteFeature.normalizeConfig({}),
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'page-route');
    assert.strictEqual(feature.components.traces?.processors?.length, 1);
    assert.ok(
        feature.components.traces?.processors?.[0] instanceof
            PageRouteSpanProcessor
    );
    assert.strictEqual(feature.components.logs?.processors?.length, 1);
    assert.ok(
        feature.components.logs?.processors?.[0] instanceof
            PageRouteLogRecordProcessor
    );
    assert.strictEqual(typeof feature.start, 'function');
    assert.strictEqual(typeof feature.shutdown, 'function');
    assert.strictEqual(typeof feature.api.setPageRoute, 'function');
});

test('createPageRouteFeature - setPageRoute stamps telemetry', () => {
    const feature = pageRouteFeature.create(
        pageRouteFeature.normalizeConfig({}),
        mockFeatureRuntime()
    );
    const spanProcessor = feature.components.traces?.processors?.[0];
    const logProcessor = feature.components.logs?.processors?.[0];
    assert.ok(spanProcessor);
    assert.ok(logProcessor);

    feature.api.setPageRoute('/checkout');
    const span = createSignal();
    const log = createSignal();
    spanProcessor.onStart(/** @type {any} */ (span));
    logProcessor.onEmit(log);
    assert.deepStrictEqual(span.attributes, {'url.template': '/checkout'});
    assert.deepStrictEqual(log.attributes, {'url.template': '/checkout'});

    feature.shutdown();
});

test('createPageRouteFeature - resolver false omits inferred routes', () => {
    const feature = pageRouteFeature.create(
        pageRouteFeature.normalizeConfig({pageRoute: {resolver: false}}),
        mockFeatureRuntime()
    );
    const logProcessor = feature.components.logs?.processors?.[0];
    assert.ok(logProcessor);

    const log = createSignal();
    logProcessor.onEmit(log);
    assert.deepStrictEqual(log.attributes, {});

    feature.shutdown();
});

test('createPageRouteFeature - shutdown clears resolver and api becomes a no-op', () => {
    const feature = pageRouteFeature.create(
        pageRouteFeature.normalizeConfig({}),
        mockFeatureRuntime()
    );
    feature.api.setPageRoute('/cart');

    feature.shutdown();
    assert.doesNotThrow(() => feature.api.setPageRoute('/ignored'));

    const span = createSignal();
    feature.components.traces?.processors?.[0]?.onStart(
        /** @type {any} */ (span)
    );
    assert.deepStrictEqual(span.attributes, {});
});
