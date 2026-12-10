/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {UserManager} from '../../../lib/user-identity/manager.js';
import {
    UserLogRecordProcessor,
    UserSpanProcessor,
} from '../../../lib/user-identity/processors.js';
import {fakeRecord} from './test-utils.js';

test('UserSpanProcessor and UserLogRecordProcessor - stamp at start/emit and follow changes', () => {
    const manager = new UserManager();
    const spans = new UserSpanProcessor({manager});
    const logs = new UserLogRecordProcessor({manager});

    const before = fakeRecord();
    spans.onStart(/** @type {any} */ (before));
    assert.deepEqual(before.attributes, {});

    manager.setUser({id: 'u-1'});
    const span = fakeRecord();
    const log = fakeRecord();
    spans.onStart(/** @type {any} */ (span));
    logs.onEmit(log);
    assert.deepEqual(span.attributes, {'user.id': 'u-1'});
    assert.deepEqual(log.attributes, {'user.id': 'u-1'});

    manager.setUser({id: 'u-2', account: 'acme'});
    const changed = fakeRecord();
    logs.onEmit(changed);
    assert.deepEqual(changed.attributes, {
        'user.id': 'u-2',
        'elastic.user.account': 'acme',
    });
    assert.deepEqual(span.attributes, {'user.id': 'u-1'});

    manager.clearUser();
    const cleared = fakeRecord();
    spans.onStart(/** @type {any} */ (cleared));
    assert.deepEqual(cleared.attributes, {});
});

test('UserSpanProcessor and UserLogRecordProcessor - forceFlush and shutdown', async () => {
    const manager = new UserManager();
    for (const p of [
        new UserSpanProcessor({manager}),
        new UserLogRecordProcessor({manager}),
    ]) {
        await p.forceFlush();
        await p.shutdown();
    }
});
