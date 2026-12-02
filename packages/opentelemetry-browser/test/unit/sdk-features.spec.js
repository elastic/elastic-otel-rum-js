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

test('createSdkFeatures - exposes a session feature with api and start', () => {
    const features = createSdkFeatures();

    assert.ok(features.session);
    assert.strictEqual(features.session.name, 'sessions');
    assert.strictEqual(typeof features.session.start, 'function');
    assert.strictEqual(typeof features.session.shutdown, 'function');
    assert.strictEqual(typeof features.session.api.getSession, 'function');
    assert.strictEqual(typeof features.shutdown, 'function');
});

test('createSdkFeatures - shutdown stops the session feature', (t) => {
    clearWebStorage();
    const features = createSdkFeatures();
    t.after(() => features.shutdown());

    features.session.start({sampleRate: 1});
    assert.ok(features.session.api.getSession());

    features.shutdown();
    assert.strictEqual(features.session.api.getSession(), undefined);
});

test('createSdkFeatures - each bundle owns an isolated session feature', () => {
    const first = createSdkFeatures();
    const second = createSdkFeatures();

    assert.notStrictEqual(first.session, second.session);
    assert.notStrictEqual(first.session.api, second.session.api);
});
