/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {frustrationFeature} from '../../../lib/frustration/feature.js';
import {RequestSpanProcessor} from '../../../lib/frustration/processor.js';
import {
    mockFeatureRuntime,
    mockFeatureStartDeps,
} from '../sdk-feature-test-utils.js';

test('createFrustrationFeature - disabled when frustration is false', () => {
    const feature = frustrationFeature.create(
        frustrationFeature.normalizeConfig({frustration: false}),
        mockFeatureRuntime()
    );

    assert.strictEqual(feature.name, 'frustration');
    assert.deepStrictEqual(feature.components, {});
    feature.start(mockFeatureStartDeps());
    feature.shutdown();
});

test('createFrustrationFeature - enabled registers request span processor', (t) => {
    const feature = frustrationFeature.create(
        frustrationFeature.normalizeConfig({frustration: true}),
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'frustration');
    assert.strictEqual(feature.components.traces?.processors?.length, 1);
    assert.ok(
        feature.components.traces?.processors?.[0] instanceof
            RequestSpanProcessor
    );
    assert.strictEqual(typeof feature.start, 'function');
    assert.strictEqual(typeof feature.shutdown, 'function');
});

test('createFrustrationFeature - start uses logger from start deps', (t) => {
    let getLoggerCalls = 0;
    const loggerProvider = {
        getLogger() {
            getLoggerCalls += 1;
            return {emit() {}, enabled: () => true};
        },
    };
    const feature = frustrationFeature.create(
        frustrationFeature.normalizeConfig({frustration: true}),
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());
    feature.start({loggerProvider});
    assert.strictEqual(getLoggerCalls, 1);
});
