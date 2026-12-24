/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {userIdentityFeature} from '../../../lib/user-identity/feature.js';
import {mockFeatureRuntime} from '../sdk-feature-test-utils.js';
import {fakeRecord} from './test-utils.js';
import {
    UserLogRecordProcessor,
    UserSpanProcessor,
} from '../../../lib/user-identity/processors.js';

test('createUserIdentityFeature - exposes user trace and log components', (t) => {
    const feature = userIdentityFeature.create({}, mockFeatureRuntime());
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'user-identity');
    assert.strictEqual(feature.components.traces?.processors?.length, 1);
    assert.ok(
        feature.components.traces?.processors?.[0] instanceof UserSpanProcessor
    );
    assert.strictEqual(feature.components.logs?.processors?.length, 1);
    assert.ok(
        feature.components.logs?.processors?.[0] instanceof
            UserLogRecordProcessor
    );
    assert.strictEqual(feature.components.traces?.sampler, undefined);
    assert.strictEqual(feature.components.logs?.sampler, undefined);
    assert.strictEqual(typeof feature.start, 'function');
    assert.strictEqual(typeof feature.shutdown, 'function');
    assert.strictEqual(typeof feature.api.setUser, 'function');
    assert.strictEqual(typeof feature.api.clearUser, 'function');
});

test('createUserIdentityFeature - api setUser and clearUser update stamped telemetry', () => {
    const feature = userIdentityFeature.create({}, mockFeatureRuntime());
    const spanProcessor = feature.components.traces?.processors?.[0];
    const logProcessor = feature.components.logs?.processors?.[0];
    assert.ok(spanProcessor);
    assert.ok(logProcessor);

    feature.api.setUser({id: 'u-1', email: 'a@example.com'});
    const span = fakeRecord();
    const log = fakeRecord();
    spanProcessor.onStart(/** @type {any} */ (span));
    logProcessor.onEmit(log);
    assert.deepEqual(span.attributes, {
        'user.id': 'u-1',
        'user.email': 'a@example.com',
    });

    feature.api.clearUser();
    const cleared = fakeRecord();
    spanProcessor.onStart(/** @type {any} */ (cleared));
    assert.deepEqual(cleared.attributes, {});

    feature.shutdown();
});

test('createUserIdentityFeature - shutdown clears identity and api becomes a no-op', () => {
    const feature = userIdentityFeature.create({}, mockFeatureRuntime());
    feature.api.setUser({id: 'u-1'});

    feature.shutdown();
    assert.doesNotThrow(() => {
        feature.api.setUser({id: 'u-2'});
        feature.api.clearUser();
    });

    const span = fakeRecord();
    feature.components.traces?.processors?.[0]?.onStart(
        /** @type {any} */ (span)
    );
    assert.deepEqual(span.attributes, {});
});

test('createUserIdentityFeature - each instance owns an isolated manager', () => {
    const first = userIdentityFeature.create({}, mockFeatureRuntime());
    const second = userIdentityFeature.create({}, mockFeatureRuntime());

    assert.notStrictEqual(first, second);
    assert.notStrictEqual(first.api, second.api);

    first.api.setUser({id: 'from-first'});
    second.api.setUser({id: 'from-second'});

    const firstSpan = fakeRecord();
    const secondSpan = fakeRecord();
    first.components.traces?.processors?.[0]?.onStart(
        /** @type {any} */ (firstSpan)
    );
    second.components.traces?.processors?.[0]?.onStart(
        /** @type {any} */ (secondSpan)
    );
    assert.deepEqual(firstSpan.attributes, {'user.id': 'from-first'});
    assert.deepEqual(secondSpan.attributes, {'user.id': 'from-second'});

    first.shutdown();
    second.shutdown();
});
