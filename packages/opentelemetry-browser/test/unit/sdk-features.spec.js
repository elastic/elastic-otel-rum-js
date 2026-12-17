/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {
    createSdkFeatures,
    isReplayLogsPipelineEnabled,
} from '../../lib/sdk/features.js';
import {mockFeatureStartDeps} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

function clearWebStorage() {
    globalThis.localStorage.clear();
    globalThis.sessionStorage.clear();
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 */
function getSessionsFeature(bundle) {
    return bundle.features.find((f) => f.name === 'session');
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 */
function getUserIdentityFeature(bundle) {
    return bundle.features.find((f) => f.name === 'user-identity');
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 */
function getPageRouteFeature(bundle) {
    return bundle.features.find((f) => f.name === 'page-route');
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 */
function getActionFeature(bundle) {
    return bundle.features.find((f) => f.name === 'action');
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 */
function getBrowserDimensionsFeature(bundle) {
    return bundle.features.find((f) => f.name === 'browser-dimensions');
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 */
function getFrustrationFeature(bundle) {
    return bundle.features.find((f) => f.name === 'frustration');
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 */
function getReplayFeature(bundle) {
    return bundle.features.find((f) => f.name === 'replay');
}

test('createSdkFeatures - registers features in startup order', () => {
    const features = createSdkFeatures({
        session: {sampleRate: 1},
        frustration: false,
    });

    assert.strictEqual(features.features.length, 7);
    assert.strictEqual(features.features[0].name, 'user-identity');
    assert.strictEqual(features.features[1].name, 'page-route');
    assert.strictEqual(features.features[2].name, 'browser-dimensions');
    assert.strictEqual(features.features[3].name, 'action');
    assert.strictEqual(features.features[4].name, 'frustration');
    assert.strictEqual(features.features[5].name, 'session');
    assert.strictEqual(features.features[6].name, 'replay');

    /** @type {import('../../lib/sdk/features.js').AnySdkFeature} */
    // @ts-expect-error - we check for `undefined` in the assertions below
    const userIdentity = getUserIdentityFeature(features);
    assert.ok(userIdentity);
    assert.strictEqual(userIdentity.name, 'user-identity');
    assert.strictEqual(userIdentity.components.traces?.processors?.length, 1);
    assert.strictEqual(userIdentity.components.logs?.processors?.length, 1);
    assert.strictEqual(typeof userIdentity.api.setUser, 'function');
    assert.strictEqual(typeof userIdentity.api.clearUser, 'function');

    /** @type {import('../../lib/sdk/features.js').AnySdkFeature} */
    // @ts-expect-error - we check for `undefined` in the assertions below
    const pageRoute = getPageRouteFeature(features);
    assert.ok(pageRoute);
    assert.strictEqual(pageRoute.name, 'page-route');
    assert.strictEqual(pageRoute.components.traces?.processors?.length, 1);
    assert.strictEqual(pageRoute.components.logs?.processors?.length, 1);
    assert.strictEqual(typeof pageRoute.api.setPageRoute, 'function');

    /** @type {import('../../lib/sdk/features.js').AnySdkFeature} */
    // @ts-expect-error - we check for `undefined` in the assertions below
    const action = getActionFeature(features);
    assert.ok(action);
    assert.strictEqual(action.name, 'action');
    assert.strictEqual(typeof action.api.addAction, 'function');

    const browserDimensions = getBrowserDimensionsFeature(features);
    assert.ok(browserDimensions);
    assert.strictEqual(
        browserDimensions.components.traces?.processors?.length,
        1
    );
    assert.strictEqual(
        browserDimensions.components.logs?.processors?.length,
        1
    );

    const frustration = getFrustrationFeature(features);
    assert.ok(frustration);
    assert.deepStrictEqual(frustration.components, {});

    /** @type {import('../../lib/sdk/features.js').AnySdkFeature} */
    // @ts-expect-error - we check for `undefined` in the assertions below
    const session = getSessionsFeature(features);
    assert.ok(session);
    assert.strictEqual(session.name, 'session');
    assert.ok(session.components.traces?.sampler);
    assert.strictEqual(typeof session.start, 'function');
    assert.strictEqual(typeof session.shutdown, 'function');
    assert.strictEqual(typeof session.api.getSession, 'function');
    assert.strictEqual(typeof session.internals?.getManager, 'function');
    assert.strictEqual(typeof features.shutdown, 'function');

    const replay = getReplayFeature(features);
    assert.ok(replay);
    assert.strictEqual(replay.name, 'replay');
    assert.deepStrictEqual(replay.components, {});
    assert.strictEqual(
        typeof replay.internals?.isLogsPipelineEnabled,
        'function'
    );
});

test('createSdkFeatures - shutdown stops every feature', (t) => {
    clearWebStorage();
    const features = createSdkFeatures({session: {sampleRate: 1}});
    t.after(() => features.shutdown());

    const session = getSessionsFeature(features);
    session?.start(mockFeatureStartDeps());
    assert.ok(session?.api.getSession());

    features.shutdown();
    assert.strictEqual(
        getSessionsFeature(features)?.api.getSession(),
        undefined
    );
});

test('createSdkFeatures - each bundle owns an isolated sessions feature', () => {
    const first = createSdkFeatures({session: {sampleRate: 1}});
    const second = createSdkFeatures({session: {sampleRate: 1}});

    const firstSession = getSessionsFeature(first);
    const secondSession = getSessionsFeature(second);
    assert.notStrictEqual(firstSession, secondSession);
    assert.notStrictEqual(firstSession?.api, secondSession?.api);
    assert.notStrictEqual(
        firstSession?.internals?.getManager(),
        secondSession?.internals?.getManager()
    );
});

test('createSdkFeatures - replay logs pipeline follows replay config and deps', () => {
    const withoutRecorder = createSdkFeatures({
        session: {sampleRate: 1},
        replay: {enabled: true},
    });
    assert.strictEqual(isReplayLogsPipelineEnabled(withoutRecorder), false);

    const enabled = createSdkFeatures(
        {session: {sampleRate: 1}, replay: {enabled: true}},
        {recorderFactory: () => ({start() {}, stop() {}})}
    );
    assert.strictEqual(isReplayLogsPipelineEnabled(enabled), true);
});

test('createSdkFeatures - shutdown stops replay before session', (t) => {
    clearWebStorage();
    const order = [];
    const bundle = createSdkFeatures(
        {session: {sampleRate: 1}, replay: {enabled: true}},
        {
            recorderFactory: () => ({start() {}, stop() {}}),
        }
    );
    t.after(() => bundle.shutdown());

    const session = getSessionsFeature(bundle);
    const replay = getReplayFeature(bundle);
    assert.ok(session);
    assert.ok(replay);

    const sessionShutdown = session.shutdown;
    session.shutdown = () => {
        order.push('session');
        sessionShutdown();
    };
    const replayShutdown = replay.shutdown;
    replay.shutdown = () => {
        order.push('replay');
        return replayShutdown();
    };

    session.start(mockFeatureStartDeps());
    replay.start(mockFeatureStartDeps());
    bundle.shutdown();
    assert.deepStrictEqual(order, ['replay', 'session']);
});

test('createSdkFeatures - feature processors expose stable name', () => {
    const features = createSdkFeatures({
        session: {sampleRate: 1},
        frustration: true,
    });

    /** @type {Record<string, {traces?: string[]; logs?: string[]}>} */
    const expectedByFeature = {
        'user-identity': {
            traces: ['UserSpanProcessor'],
            logs: ['UserLogRecordProcessor'],
        },
        'page-route': {
            traces: ['PageRouteSpanProcessor'],
            logs: ['PageRouteLogRecordProcessor'],
        },
        'browser-dimensions': {
            traces: ['BrowserDimensionsSpanProcessor'],
            logs: ['BrowserDimensionsLogRecordProcessor'],
        },
        frustration: {traces: ['RequestSpanProcessor']},
        session: {
            traces: ['SessionSpanProcessor'],
            logs: [
                'SessionLogAttributesProcessor',
                'SessionLogSequenceProcessor',
            ],
        },
    };

    for (const feature of features.features) {
        const expected = expectedByFeature[feature.name];
        if (!expected) {
            continue;
        }
        if (expected.traces) {
            const names = feature.components.traces?.processors?.map(
                (p) => p.name
            );
            assert.deepStrictEqual(names, expected.traces);
        }
        if (expected.logs) {
            const names = feature.components.logs?.processors?.map(
                (p) => p.name
            );
            assert.deepStrictEqual(names, expected.logs);
        }
    }
});
