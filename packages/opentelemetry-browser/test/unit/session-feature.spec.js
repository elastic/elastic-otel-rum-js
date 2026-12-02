/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createSessionFeature} from '../../lib/session.js';
import {installUnitTestGlobals, MemoryStorage} from './session-utils.js';

installUnitTestGlobals();

function clearWebStorage() {
    globalThis.localStorage.clear();
    globalThis.sessionStorage.clear();
}

test('createSessionFeature - start contributes session trace and log components', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'sessions');

    const components = feature.start({sampleRate: 1});

    assert.ok(components.traces?.sampler);
    assert.strictEqual(components.traces?.processors?.length, 1);
    assert.ok(components.logs?.sampler);
    assert.strictEqual(components.logs?.processors?.length, 1);
    assert.ok(feature.api.getSession()?.id);
});

test('createSessionFeature - shutdown clears the public API session', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    feature.start({sampleRate: 1});
    assert.ok(feature.api.getSession());

    feature.shutdown();
    assert.strictEqual(feature.api.getSession(), undefined);
});

test('createSessionFeature - each instance exposes its own api object', () => {
    const first = createSessionFeature();
    const second = createSessionFeature();

    assert.notStrictEqual(first.api, second.api);
});

test('createSessionFeature - shutdown on one instance does not clear another', (t) => {
    clearWebStorage();
    const left = createSessionFeature();
    const right = createSessionFeature();
    t.after(() => {
        left.shutdown();
        right.shutdown();
    });

    left.start({sampleRate: 1});
    right.start({sampleRate: 1});

    left.shutdown();
    assert.strictEqual(left.api.getSession(), undefined);
    assert.ok(right.api.getSession());
});

test('createSessionFeature - returns no components when web storage is missing', (t) => {
    const originals = [globalThis.localStorage, globalThis.sessionStorage];
    // @ts-expect-error - simulate unavailable storage
    globalThis.localStorage = undefined;
    // @ts-expect-error - simulate unavailable storage
    globalThis.sessionStorage = undefined;
    t.after(() => {
        globalThis.localStorage = originals[0];
        globalThis.sessionStorage = originals[1];
    });

    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    assert.deepStrictEqual(feature.start({}), {});
    assert.strictEqual(feature.api.getSession(), undefined);
});

test('createSessionFeature - session sampler drops spans when the session is not sampled', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    const components = feature.start({sampleRate: 0});

    const session = feature.api.getSession();
    assert.strictEqual(session?.sampled, false);

    const decision = components.traces?.sampler?.shouldSample(
        {},
        'trace',
        'span',
        0,
        {},
        []
    );
    assert.strictEqual(decision?.decision, 0);
});

test('createSessionFeature - session log sampler drops logs when the session is not sampled', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    const components = feature.start({sampleRate: 0});
    assert.strictEqual(feature.api.getSession()?.sampled, false);
    assert.strictEqual(
        components.logs?.sampler?.shouldSample({
            eventName: 'test.event',
        }),
        false
    );
});

test('createSessionFeature - isolates state across starts in one instance', (t) => {
    const originals = [globalThis.localStorage, globalThis.sessionStorage];
    globalThis.localStorage = new MemoryStorage();
    globalThis.sessionStorage = new MemoryStorage();
    t.after(() => {
        globalThis.localStorage = originals[0];
        globalThis.sessionStorage = originals[1];
    });

    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    feature.start({sampleRate: 1});
    const firstId = feature.api.getSession()?.id;
    feature.shutdown();

    feature.start({sampleRate: 1});
    const secondId = feature.api.getSession()?.id;

    assert.ok(firstId);
    assert.ok(secondId);
});
