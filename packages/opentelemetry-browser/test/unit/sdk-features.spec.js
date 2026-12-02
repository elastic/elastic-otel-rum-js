/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createSdkFeatures} from '../../lib/sdk/features.js';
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
    return bundle.features.find((f) => f.name === 'sessions');
}

test('createSdkFeatures - registers the sessions feature', () => {
    const features = createSdkFeatures();

    assert.strictEqual(features.features.length, 1);
    /** @type {import('../../lib/sdk/features.js').AnySdkFeature} */
    // @ts-expect-error - we check fr `undefined` in the 1st assertion
    const session = getSessionsFeature(features);
    assert.ok(session);
    assert.strictEqual(session.name, 'sessions');
    assert.strictEqual(typeof session.getComponents, 'function');
    assert.strictEqual(typeof session.start, 'function');
    assert.strictEqual(typeof session.shutdown, 'function');
    assert.strictEqual(typeof session.api.getSession, 'function');
    assert.strictEqual(typeof features.shutdown, 'function');
});

test('createSdkFeatures - shutdown stops every feature', (t) => {
    clearWebStorage();
    const features = createSdkFeatures();
    t.after(() => features.shutdown());

    const session = getSessionsFeature(features);
    session?.getComponents({sampleRate: 1});
    session?.start();
    assert.ok(getSessionsFeature(features)?.api.getSession());

    features.shutdown();
    assert.strictEqual(
        getSessionsFeature(features)?.api.getSession(),
        undefined
    );
});

test('createSdkFeatures - each bundle owns an isolated sessions feature', () => {
    const first = createSdkFeatures();
    const second = createSdkFeatures();

    const firstSession = getSessionsFeature(first);
    const secondSession = getSessionsFeature(second);
    assert.notStrictEqual(firstSession, secondSession);
    assert.notStrictEqual(firstSession?.api, secondSession?.api);
});
