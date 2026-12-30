/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {userIdentityFeature} from '../../../lib/user-identity/feature.js';
import {CONTEXT_STORAGE_KEY} from '../../../lib/user-identity/persistence.js';
import {mockFeatureRuntime} from '../sdk-feature-test-utils.js';
import {fakeRecord, fakeStorage} from './test-utils.js';

/** @param {string} id */
const sessionInfo = (id) => /** @type {any} */ ({id});

/**
 * Replaces `localStorage` for the test, like a browser would have it.
 * @param {import('node:test').TestContext} t
 * @param {Storage | undefined} storage
 */
function stubLocalStorage(t, storage) {
    const original = Object.getOwnPropertyDescriptor(
        globalThis,
        'localStorage'
    );
    Object.defineProperty(globalThis, 'localStorage', {
        value: storage,
        configurable: true,
        writable: true,
    });
    t.after(() => {
        if (original) {
            Object.defineProperty(globalThis, 'localStorage', original);
        } else {
            delete globalThis.localStorage;
        }
    });
}

/** @param {ReturnType<typeof userIdentityFeature.create>} feature */
function stampedLog(feature) {
    const log = fakeRecord();
    feature.components.logs?.processors?.[0]?.onEmit(/** @type {any} */ (log));
    return log.attributes;
}

test('userIdentityFeature - exposes setAttributes and clearAttributes stamped on spans and logs', (t) => {
    stubLocalStorage(t, undefined);
    const feature = userIdentityFeature.create({}, mockFeatureRuntime());
    t.after(() => feature.shutdown());
    assert.strictEqual(typeof feature.api.setAttributes, 'function');
    assert.strictEqual(typeof feature.api.clearAttributes, 'function');

    feature.api.setAttributes({brand: 'acme'});
    const span = fakeRecord();
    feature.components.traces?.processors?.[0]?.onStart(
        /** @type {any} */ (span)
    );
    assert.deepEqual(span.attributes, {'elastic.attributes.brand': 'acme'});
    assert.deepEqual(stampedLog(feature), {
        'elastic.attributes.brand': 'acme',
    });

    feature.api.clearAttributes();
    assert.deepEqual(stampedLog(feature), {});
});

test('userIdentityFeature - restores the state of the session after a page load', (t) => {
    const storage = fakeStorage();
    stubLocalStorage(t, storage);

    const firstRuntime = mockFeatureRuntime();
    const first = userIdentityFeature.create({}, firstRuntime);
    firstRuntime.bus.publish('session:start', sessionInfo('s-1'));
    first.api.setUser({id: 'u-1', attributes: {plan: 'premium'}});
    first.api.setAttributes({brand: 'acme'});
    first.shutdown();

    const runtime = mockFeatureRuntime();
    const reloaded = userIdentityFeature.create({}, runtime);
    t.after(() => reloaded.shutdown());
    assert.deepEqual(stampedLog(reloaded), {}, 'nothing before the session');

    runtime.bus.publish('session:start', sessionInfo('s-1'));
    assert.deepEqual(stampedLog(reloaded), {
        'user.id': 'u-1',
        'elastic.user.attributes.plan': 'premium',
        'elastic.attributes.brand': 'acme',
    });
});

test('userIdentityFeature - a new session does not inherit the previous one from storage', (t) => {
    const storage = fakeStorage();
    stubLocalStorage(t, storage);

    const firstRuntime = mockFeatureRuntime();
    const first = userIdentityFeature.create({}, firstRuntime);
    firstRuntime.bus.publish('session:start', sessionInfo('s-1'));
    first.api.setUser({id: 'u-1'});
    first.shutdown();

    const runtime = mockFeatureRuntime();
    const reloaded = userIdentityFeature.create({}, runtime);
    t.after(() => reloaded.shutdown());
    runtime.bus.publish('session:start', sessionInfo('s-2'));
    assert.deepEqual(stampedLog(reloaded), {});
    assert.strictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);
});

test('userIdentityFeature - session end removes the persisted state', (t) => {
    const storage = fakeStorage();
    stubLocalStorage(t, storage);
    const runtime = mockFeatureRuntime();
    const feature = userIdentityFeature.create({}, runtime);
    t.after(() => feature.shutdown());

    runtime.bus.publish('session:start', sessionInfo('s-1'));
    feature.api.setAttributes({brand: 'acme'});
    assert.notStrictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);

    runtime.bus.publish('session:end', sessionInfo('s-1'));
    assert.strictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);
});

test('userIdentityFeature - shutdown leaves the persisted state and stops listening to the session', (t) => {
    const storage = fakeStorage();
    stubLocalStorage(t, storage);
    const runtime = mockFeatureRuntime();
    const feature = userIdentityFeature.create({}, runtime);
    runtime.bus.publish('session:start', sessionInfo('s-1'));
    feature.api.setUser({id: 'u-1'});

    feature.shutdown();
    runtime.bus.publish('session:end', sessionInfo('s-1'));
    assert.notStrictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);
});

test('userIdentityFeature - keeps working in memory without usable storage', (t) => {
    stubLocalStorage(t, fakeStorage({failWrites: true}));
    const runtime = mockFeatureRuntime();
    const feature = userIdentityFeature.create({}, runtime);
    t.after(() => feature.shutdown());

    runtime.bus.publish('session:start', sessionInfo('s-1'));
    feature.api.setUser({id: 'u-1'});
    feature.api.setAttributes({brand: 'acme'});
    assert.deepEqual(stampedLog(feature), {
        'user.id': 'u-1',
        'elastic.attributes.brand': 'acme',
    });
});
