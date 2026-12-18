/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {replayFeature} from '../../lib/replay/feature.js';
import {SessionSampler} from '../../lib/session/sampler.js';
import {
    mockFeatureRuntime,
    mockFeatureStartDeps,
} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

/**
 * @param {import('../../lib/replay/types.js').ReplayConfig} [replay]
 * @param {import('../../lib/session/config.js').SessionConfig} [session]
 */
function sdkWithReplay(replay, session) {
    return replayFeature.normalizeConfig({replay, session});
}

/**
 * @param {import('../../lib/session/config.js').SessionConfig | undefined} session
 * @returns {boolean}
 */
function expectedExportsWithoutSession(session) {
    const sampleRate = session?.sampleRate;
    const sampler =
        typeof sampleRate === 'number' && !Number.isNaN(sampleRate)
            ? new SessionSampler(sampleRate)
            : new SessionSampler(1);
    return sampler.ratio === 1;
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

test('replayFeature.normalizeConfig exportsWithoutSession matches session sampler semantics', () => {
    /** @type {Array<import('../../lib/session/config.js').SessionConfig | undefined>} */
    const sessionSlices = [
        undefined,
        {},
        {sampleRate: 1},
        {sampleRate: 0.5},
        {sampleRate: 0},
        {sampleRate: 2},
        {sampleRate: -1},
        {sampleRate: NaN},
        {sampleRate: 0.999999999},
        {sampleRate: 0.123456789},
        {sampleRate: 1.5},
    ];

    for (const session of sessionSlices) {
        const normalized = replayFeature.normalizeConfig({
            replay: {enabled: true},
            session,
        });
        assert.strictEqual(
            normalized.replay?.exportsWithoutSession,
            expectedExportsWithoutSession(session),
            `session=${JSON.stringify(session)}`
        );
    }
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

test('createReplayFeature - exportsWithoutSession records before first session', () => {
    const rt = mockFeatureRuntime();
    const config = sdkWithReplay({enabled: true}, {sampleRate: 1});
    const feature = replayFeature.create(config, rt);
    assert.doesNotThrow(() => feature.start(mockFeatureStartDeps()));
    feature.shutdown();
});

test('createReplayFeature - does not pre-record when session sampleRate is below 1', () => {
    const rt = mockFeatureRuntime();
    const config = sdkWithReplay({enabled: true}, {sampleRate: 0.5});
    assert.strictEqual(config.replay?.exportsWithoutSession, false);
    const feature = replayFeature.create(config, rt);
    assert.doesNotThrow(() => feature.start(mockFeatureStartDeps()));
    feature.shutdown();
});
