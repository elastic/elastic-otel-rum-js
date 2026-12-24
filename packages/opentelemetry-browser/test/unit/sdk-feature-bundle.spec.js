/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createSdkFeatureBundle} from '../../lib/sdk/features.js';
import {defaultEntryFeatureModules} from './sdk-entry-feature-modules.js';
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

test('createSdkFeatureBundle - default entry modules match sdk-default.js', () => {
    const bundle = createSdkFeatureBundle(
        {session: {sampleRate: 1}},
        defaultEntryFeatureModules
    );

    assert.strictEqual(bundle.features.length, 4);
    assert.deepStrictEqual(
        bundle.features.map((f) => f.name),
        ['user-identity', 'page-route', 'action', 'session']
    );
});

test('createSdkFeatureBundle - registers expected feature APIs and components', () => {
    const bundle = createSdkFeatureBundle(
        {session: {sampleRate: 1}},
        defaultEntryFeatureModules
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

    const session = findFeature(bundle, 'session');
    assert.ok(session);
    assert.ok(session.components.traces?.sampler);
    assert.strictEqual(typeof session.start, 'function');
    assert.strictEqual(typeof session.shutdown, 'function');
    assert.strictEqual(typeof session.api.getSession, 'function');
    assert.strictEqual(typeof bundle.shutdown, 'function');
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
        defaultEntryFeatureModules
    );
    const second = createSdkFeatureBundle(
        {session: {sampleRate: 1}},
        defaultEntryFeatureModules
    );

    const firstSession = findFeature(first, 'session');
    const secondSession = findFeature(second, 'session');
    assert.notStrictEqual(firstSession, secondSession);
    assert.notStrictEqual(firstSession?.api, secondSession?.api);
});
