/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createReplayFeature} from '../../lib/replay/feature.js';
import {mockFeatureStartDeps} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

test('createReplayFeature - exposes empty api and no components', () => {
    const feature = createReplayFeature(
        {enabled: false},
        {},
        {resolveSessionManager: () => undefined}
    );
    assert.strictEqual(feature.name, 'replay');
    assert.deepStrictEqual(feature.api, {});
    assert.deepStrictEqual(feature.components, {});
    assert.strictEqual(
        typeof feature.internals?.isLogsPipelineEnabled,
        'function'
    );
});

test('createReplayFeature - start does not throw without recorder factory', () => {
    const feature = createReplayFeature(
        {enabled: true},
        {},
        // @ts-expect-error - mock session manager
        {resolveSessionManager: () => ({getSession: () => ({sampled: true})})}
    );
    assert.doesNotThrow(() => feature.start(mockFeatureStartDeps()));
});
