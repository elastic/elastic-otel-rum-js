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

test('createReplayFeature - start runs recorder and shutdown stops it', async () => {
    let recorderStarts = 0;
    let recorderStops = 0;
    const feature = createReplayFeature(
        {enabled: true},
        {
            recorderFactory: () => ({
                start() {
                    recorderStarts += 1;
                },
                stop() {
                    recorderStops += 1;
                },
            }),
        },
        {
            resolveSessionManager: () => ({
                // @ts-expect-error - mock session manager
                getSession: () => ({sampled: true}),
                exportsWithoutSession: () => false,
            }),
        }
    );

    feature.start(mockFeatureStartDeps());
    assert.strictEqual(recorderStarts, 1);
    assert.strictEqual(recorderStops, 0);

    await feature.shutdown();
    assert.strictEqual(recorderStops, 1);

    feature.start(mockFeatureStartDeps());
    assert.strictEqual(recorderStarts, 2);
    assert.strictEqual(recorderStops, 1);
});
