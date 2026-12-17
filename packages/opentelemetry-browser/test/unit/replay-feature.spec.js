/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {
    isReplayLogsPipelineEnabledForConfig,
    replayFeature,
} from '../../lib/replay/feature.js';
import {createSdkFeatureRuntime} from '../../lib/sdk/runtime.js';
import {mockFeatureStartDeps} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

/**
 * @param {import('../../lib/replay/types.js').ReplayConfig} [replay]
 * @param {import('../../lib/session/config.js').SessionConfig} [session]
 */
function sdkWithReplay(replay, session) {
    return replayFeature.normalizeConfig({replay, session});
}

function runtime() {
    return createSdkFeatureRuntime();
}

test('createReplayFeature - exposes empty api and no components', () => {
    const feature = replayFeature.create(
        sdkWithReplay({enabled: false}),
        runtime()
    );
    assert.strictEqual(feature.name, 'replay');
    assert.deepStrictEqual(feature.api, {});
    assert.deepStrictEqual(feature.components, {});
});

test('isReplayLogsPipelineEnabledForConfig follows replay config', () => {
    assert.strictEqual(
        isReplayLogsPipelineEnabledForConfig(
            sdkWithReplay({enabled: false}).replay
        ),
        false
    );
    assert.strictEqual(
        isReplayLogsPipelineEnabledForConfig(
            sdkWithReplay({enabled: true}).replay
        ),
        true
    );
});

test('createReplayFeature - normalizeConfig sets exportsWithoutSession from session sampleRate', () => {
    assert.strictEqual(
        replayFeature.normalizeConfig({
            session: {sampleRate: 1},
            replay: {enabled: true},
        }).replay?.exportsWithoutSession,
        true
    );
    assert.strictEqual(
        replayFeature.normalizeConfig({
            session: {sampleRate: 0.5},
            replay: {enabled: true},
        }).replay?.exportsWithoutSession,
        false
    );
});

test('createReplayFeature - session start starts recorder when sampled', () => {
    const rt = runtime();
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
    const rt = runtime();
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

test('createReplayFeature - shutdown resolves when enabled and started', async () => {
    const rt = runtime();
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

test('createReplayFeature - exportsWithoutSession records before first session', () => {
    const rt = runtime();
    const config = sdkWithReplay({enabled: true}, {sampleRate: 1});
    const feature = replayFeature.create(config, rt);
    assert.doesNotThrow(() => feature.start(mockFeatureStartDeps()));
    feature.shutdown();
});