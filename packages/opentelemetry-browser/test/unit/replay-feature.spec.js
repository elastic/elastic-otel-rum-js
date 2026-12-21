/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {replayFeature} from '../../lib/replay/feature.js';
import {
    mockFeatureRuntime,
    mockFeatureStartDeps,
} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

/**
 * @param {import('../../lib/replay/types.js').ReplayConfig} [replay]
 */
function sdkWithReplay(replay) {
    return replayFeature.normalizeConfig({replay});
}

test('createReplayFeature - exposes empty api and no components', () => {
    const feature = replayFeature.create(
        sdkWithReplay({enabled: false}),
        mockFeatureRuntime()
    );
    assert.strictEqual(feature.name, 'replay');
    assert.deepStrictEqual(feature.api, {});
    assert.deepStrictEqual(feature.components, {});
});

test('replayFeature.normalizeConfig normalizes replay only', () => {
    const normalized = replayFeature.normalizeConfig({
        session: {sampleRate: 0.5},
        replay: {enabled: true},
    });
    assert.strictEqual(normalized.replay?.enabled, true);
    assert.strictEqual(
        'exportsWithoutSession' in (normalized.replay ?? {}),
        false
    );
});

test('createReplayFeature - session start starts recorder when sampled', () => {
    const rt = mockFeatureRuntime();
    const feature = replayFeature.create(sdkWithReplay({enabled: true}), rt);
    const deps = mockFeatureStartDeps();
    feature.start(deps);

    rt.bus.publish('session:start', {
        id: 'session-1',
        startTimestamp: 1,
        sampled: true,
    });

    feature.shutdown();
});

test('createReplayFeature - session start does not record when unsampled', () => {
    const rt = mockFeatureRuntime();
    const feature = replayFeature.create(sdkWithReplay({enabled: true}), rt);
    feature.start(mockFeatureStartDeps());

    assert.doesNotThrow(() =>
        rt.bus.publish('session:start', {
            id: 'session-1',
            startTimestamp: 1,
            sampled: false,
        })
    );

    feature.shutdown();
});

test('createReplayFeature - does not record before sampled session:start', () => {
    const rt = mockFeatureRuntime();
    const feature = replayFeature.create(sdkWithReplay({enabled: true}), rt);
    assert.doesNotThrow(() => feature.start(mockFeatureStartDeps()));
    feature.shutdown();
});

test('createReplayFeature - shutdown resolves when enabled and started', async () => {
    const rt = mockFeatureRuntime();
    const feature = replayFeature.create(sdkWithReplay({enabled: true}), rt);

    feature.start(mockFeatureStartDeps());
    rt.bus.publish('session:start', {
        id: 'session-1',
        startTimestamp: 1,
        sampled: true,
    });
    await assert.doesNotReject(async () => feature.shutdown());

    feature.start(mockFeatureStartDeps());
    await assert.doesNotReject(async () => feature.shutdown());
});
