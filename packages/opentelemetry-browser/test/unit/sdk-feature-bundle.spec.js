/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createSdkFeatureBundle} from '../../lib/sdk/features.js';
import {
    defaultEntryFeatureModules,
    replayEntryFeatureModules,
} from './sdk-entry-feature-modules.js';
import {mockFeatureStartDeps} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

function clearWebStorage() {
    globalThis.localStorage.clear();
    globalThis.sessionStorage.clear();
}

/**
 * @param {import('../../lib/sdk/features.js').SdkFeatureBundle} bundle
 * @param {string} name
 */
function findFeature(bundle, name) {
    return bundle.features.find((f) => f.name === name);
}

test('createSdkFeatureBundle - default entry modules exclude replay', () => {
    const bundle = createSdkFeatureBundle(
        {session: {sampleRate: 1}},
        defaultEntryFeatureModules
    );

    assert.strictEqual(bundle.features.length, 6);
    assert.deepStrictEqual(
        bundle.features.map((f) => f.name),
        [
            'user-identity',
            'page-route',
            'browser-dimensions',
            'action',
            'frustration',
            'session',
        ]
    );
    assert.strictEqual(findFeature(bundle, 'replay'), undefined);
});

test('createSdkFeatureBundle - replay entry modules register in startup order', () => {
    const bundle = createSdkFeatureBundle(
        {session: {sampleRate: 1}, frustration: false},
        replayEntryFeatureModules
    );

    assert.strictEqual(bundle.features.length, 7);
    assert.deepStrictEqual(
        bundle.features.map((f) => f.name),
        [
            'user-identity',
            'page-route',
            'browser-dimensions',
            'action',
            'frustration',
            'session',
            'replay',
        ]
    );

    const userIdentity = findFeature(bundle, 'user-identity');
    assert.ok(userIdentity);
    assert.strictEqual(userIdentity.components.traces?.processors?.length, 1);
    assert.strictEqual(userIdentity.components.logs?.processors?.length, 1);
    assert.strictEqual(typeof userIdentity.api.setUser, 'function');
    assert.strictEqual(typeof userIdentity.api.clearUser, 'function');

    const pageRoute = findFeature(bundle, 'page-route');
    assert.ok(pageRoute);
    assert.strictEqual(pageRoute.components.traces?.processors?.length, 1);
    assert.strictEqual(pageRoute.components.logs?.processors?.length, 1);
    assert.strictEqual(typeof pageRoute.api.setPageRoute, 'function');

    const action = findFeature(bundle, 'action');
    assert.ok(action);
    assert.strictEqual(typeof action.api.addAction, 'function');

    const browserDimensions = findFeature(bundle, 'browser-dimensions');
    assert.ok(browserDimensions);
    assert.strictEqual(
        browserDimensions.components.traces?.processors?.length,
        1
    );
    assert.strictEqual(
        browserDimensions.components.logs?.processors?.length,
        1
    );

    const frustration = findFeature(bundle, 'frustration');
    assert.ok(frustration);
    assert.deepStrictEqual(frustration.components, {});

    const session = findFeature(bundle, 'session');
    assert.ok(session);
    assert.ok(session.components.traces?.sampler);
    assert.strictEqual(typeof session.start, 'function');
    assert.strictEqual(typeof session.shutdown, 'function');
    assert.strictEqual(typeof session.api.getSession, 'function');
    assert.strictEqual(typeof bundle.shutdown, 'function');

    const replay = findFeature(bundle, 'replay');
    assert.ok(replay);
    assert.deepStrictEqual(replay.components, {});
});

test('createSdkFeatureBundle - shutdown stops session feature', (t) => {
    clearWebStorage();
    const bundle = createSdkFeatureBundle(
        {session: {sampleRate: 1}},
        defaultEntryFeatureModules
    );
    t.after(() => bundle.shutdown());

    const session = findFeature(bundle, 'session');
    session?.start(mockFeatureStartDeps());
    assert.ok(session?.api.getSession());

    bundle.shutdown();
    assert.strictEqual(
        findFeature(bundle, 'session')?.api.getSession(),
        undefined
    );
});

test('createSdkFeatureBundle - each bundle has its own session feature instance', () => {
    const first = createSdkFeatureBundle(
        {session: {sampleRate: 1}},
        replayEntryFeatureModules
    );
    const second = createSdkFeatureBundle(
        {session: {sampleRate: 1}},
        replayEntryFeatureModules
    );

    const firstSession = findFeature(first, 'session');
    const secondSession = findFeature(second, 'session');
    assert.notStrictEqual(firstSession, secondSession);
    assert.notStrictEqual(firstSession?.api, secondSession?.api);
});

test('createSdkFeatureBundle - shutdown stops replay before session', (t) => {
    clearWebStorage();
    /** @type {string[]} */
    const order = [];
    const bundle = createSdkFeatureBundle(
        {session: {sampleRate: 1}, replay: {enabled: true}},
        replayEntryFeatureModules
    );
    t.after(() => bundle.shutdown());

    const session = findFeature(bundle, 'session');
    const replay = findFeature(bundle, 'replay');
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

test('createSdkFeatureBundle - feature processors expose stable name', () => {
    const bundle = createSdkFeatureBundle(
        {session: {sampleRate: 1}, frustration: true},
        replayEntryFeatureModules
    );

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

    for (const feature of bundle.features) {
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
