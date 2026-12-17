/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {replayFeature} from '../../lib/replay/feature.js';
import {mockFeatureStartDeps} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

/**
 * @param {import('../../lib/replay/types.js').ReplayConfig} replay
 */
function sdkWithReplay(replay) {
    return replayFeature.normalizeConfig({replay});
}

test('createReplayFeature - exposes empty api and no components', () => {
    const feature = replayFeature.create(sdkWithReplay({enabled: false}), {
        resolveSessionManager: () => undefined,
    });
    assert.strictEqual(feature.name, 'replay');
    assert.deepStrictEqual(feature.api, {});
    assert.deepStrictEqual(feature.components, {});
    assert.strictEqual(
        typeof feature.internals?.isLogsPipelineEnabled,
        'function'
    );
});

test('createReplayFeature - isLogsPipelineEnabled follows config and session wiring', () => {
    const disabled = replayFeature.create(sdkWithReplay({enabled: false}), {
        resolveSessionManager: () => ({}),
    });
    assert.strictEqual(disabled.internals?.isLogsPipelineEnabled(), false);

    const noManager = replayFeature.create(sdkWithReplay({enabled: true}), {
        resolveSessionManager: () => undefined,
    });
    assert.strictEqual(noManager.internals?.isLogsPipelineEnabled(), false);

    const enabled = replayFeature.create(sdkWithReplay({enabled: true}), {
        // @ts-expect-error - mock session manager
        resolveSessionManager: () => ({}),
    });
    assert.strictEqual(enabled.internals?.isLogsPipelineEnabled(), true);
});

test('createReplayFeature - start does not throw when enabled', () => {
    const feature = replayFeature.create(sdkWithReplay({enabled: true}), {
        // @ts-expect-error - mock session manager
        resolveSessionManager: () => ({getSession: () => ({sampled: true})}),
    });
    assert.doesNotThrow(() => feature.start(mockFeatureStartDeps()));
});

test('createReplayFeature - shutdown resolves when enabled and started', async () => {
    const feature = replayFeature.create(sdkWithReplay({enabled: true}), {
        resolveSessionManager: () => ({
            // @ts-expect-error - mock session manager
            getSession: () => ({sampled: true}),
            exportsWithoutSession: () => false,
        }),
    });

    feature.start(mockFeatureStartDeps());
    await assert.doesNotReject(async () => feature.shutdown());

    assert.doesNotThrow(() => feature.start(mockFeatureStartDeps()));
    await assert.doesNotReject(async () => feature.shutdown());
});