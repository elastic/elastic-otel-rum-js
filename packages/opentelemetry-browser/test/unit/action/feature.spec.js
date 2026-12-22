/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {afterEach, beforeEach, mock, test} from 'node:test';

import {actionFeature} from '../../../lib/action/feature.js';
import {patchLoggerEmit} from '../../../lib/sdk/logger-patch.js';
import {createSdkLogSampler} from '../../../lib/sdk/sampler.js';
import {EDOT_VERSION} from '../../../lib/version.js';
import {
    mockFeatureRuntime,
    mockFeatureStartDeps,
} from '../sdk-feature-test-utils.js';

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';
const HREF = 'https://example.test/';

/** @type {Location | undefined} */
let previousLocation;

beforeEach(() => {
    previousLocation = globalThis.location;
    globalThis.location = /** @type {any} */ ({href: HREF});
});

afterEach(() => {
    if (previousLocation === undefined) {
        delete (/** @type {any} */ (globalThis).location);
    } else {
        globalThis.location = previousLocation;
    }
});

test('createActionFeature - exposes addAction API', (t) => {
    const feature = actionFeature.create({}, mockFeatureRuntime());
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'action');
    assert.strictEqual(feature.components.traces, undefined);
    assert.strictEqual(feature.components.logs, undefined);
    assert.strictEqual(typeof feature.start, 'function');
    assert.strictEqual(typeof feature.shutdown, 'function');
    assert.strictEqual(typeof feature.api.addAction, 'function');
});

test('createActionFeature - addAction is a no-op until start', () => {
    const feature = actionFeature.create({}, mockFeatureRuntime());
    assert.doesNotThrow(() => feature.api.addAction('before-start'));
});

test('createActionFeature - shutdown disables addAction', () => {
    const feature = actionFeature.create({}, mockFeatureRuntime());
    feature.start(mockFeatureStartDeps());
    assert.doesNotThrow(() => feature.api.addAction('test'));
    feature.shutdown();
    assert.doesNotThrow(() => feature.api.addAction('test'));
});

test('createActionFeature - routes addAction through EDOT loggerProvider not the global one', (t) => {
    const foreignEmit = mock.fn(() => undefined);
    const edotEmit = mock.fn(() => undefined);
    const foreignProvider = {
        getLogger() {
            return {emit: foreignEmit, enabled: () => true};
        },
    };
    const edotProvider = {
        getLogger(name, version) {
            assert.strictEqual(name, EDOT_SCOPE_NAME);
            assert.strictEqual(version, EDOT_VERSION);
            return {emit: edotEmit, enabled: () => true};
        },
    };
    const acceptAll = createSdkLogSampler([{shouldSample: () => true}]);
    const restoreForeign = patchLoggerEmit(foreignProvider, acceptAll);
    const restoreEdot = patchLoggerEmit(edotProvider, acceptAll);
    t.after(() => {
        restoreForeign();
        restoreEdot();
        mock.reset();
    });

    const feature = actionFeature.create({}, mockFeatureRuntime());
    feature.start({loggerProvider: edotProvider});
    feature.api.addAction('allowed');
    assert.strictEqual(edotEmit.mock.callCount(), 1);
    assert.strictEqual(foreignEmit.mock.callCount(), 0);
    feature.shutdown();
});

test('createActionFeature - honors log sampler on EDOT logger', (t) => {
    const edotEmit = mock.fn(() => undefined);
    const edotProvider = {
        getLogger() {
            return {emit: edotEmit, enabled: () => true};
        },
    };
    const restoreEdot = patchLoggerEmit(
        edotProvider,
        createSdkLogSampler([{shouldSample: () => false}])
    );
    t.after(() => {
        restoreEdot();
        mock.reset();
    });

    const feature = actionFeature.create({}, mockFeatureRuntime());
    feature.start({loggerProvider: edotProvider});
    feature.api.addAction('blocked');
    assert.strictEqual(edotEmit.mock.callCount(), 0);
});
