/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {
    MAX_USER_ATTRIBUTES,
    MAX_USER_VALUE_LENGTH,
    UserManager,
} from '../../../lib/user-identity/manager.js';
import {
    CONTEXT_STORAGE_KEY,
    ContextStore,
} from '../../../lib/user-identity/persistence.js';
import {fakeStorage} from './test-utils.js';

/**
 * @param {Storage} storage
 * @param {unknown} record
 */
function seed(storage, record) {
    storage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify(record));
}

test('ContextStore - round trips the context of a session', () => {
    const store = new ContextStore(fakeStorage());
    const context = {
        user: {'user.id': 'u-1', 'elastic.user.attributes.plan': 'premium'},
        attributes: {'elastic.attributes.brand': 'acme'},
    };
    store.save('s-1', context);
    assert.deepEqual(store.load('s-1'), context);
});

test('ContextStore - ignores what was stored for another session', () => {
    const store = new ContextStore(fakeStorage());
    store.save('s-1', {user: {'user.id': 'u-1'}, attributes: {}});
    assert.strictEqual(store.load('s-2'), undefined);
});

test('ContextStore - remove deletes the record', () => {
    const store = new ContextStore(fakeStorage());
    store.save('s-1', {user: {'user.id': 'u-1'}, attributes: {}});
    store.remove();
    assert.strictEqual(store.load('s-1'), undefined);
});

test('ContextStore - corrupt or unrelated records are ignored', () => {
    const storage = fakeStorage();
    const store = new ContextStore(storage);
    for (const raw of ['not json', '[]', 'null', '"s-1"', '{}']) {
        storage.setItem(CONTEXT_STORAGE_KEY, raw);
        assert.strictEqual(store.load('s-1'), undefined, raw);
    }
});

test('ContextStore - re-validates keys, values and limits of a stored record', () => {
    const storage = fakeStorage();
    const store = new ContextStore(storage);
    /** @type {Record<string, unknown>} */
    const user = {
        'user.id': 'u-1',
        'user.email': 'e'.repeat(MAX_USER_VALUE_LENGTH + 5),
        'session.id': 'forged',
        'elastic.attributes.brand': 'wrong bucket',
        'elastic.user.attributes.': 'no key',
        'elastic.user.attributes.bad': {nested: true},
    };
    for (let i = 0; i < MAX_USER_ATTRIBUTES + 2; i++) {
        user[`elastic.user.attributes.k${i}`] = 'v';
    }
    seed(storage, {
        sessionId: 's-1',
        user,
        attributes: {
            'elastic.attributes.brand': 'acme',
            'elastic.attributes.nan': null,
            'user.id': 'wrong bucket',
            other: 'x',
        },
    });

    const loaded = store.load('s-1');
    assert.ok(loaded);
    assert.strictEqual(loaded.user['user.id'], 'u-1');
    assert.strictEqual(
        loaded.user['user.email'],
        'e'.repeat(MAX_USER_VALUE_LENGTH)
    );
    assert.deepEqual(
        Object.keys(loaded.user).filter((k) =>
            k.startsWith('elastic.user.attributes.')
        ).length,
        MAX_USER_ATTRIBUTES
    );
    for (const key of [
        'session.id',
        'elastic.attributes.brand',
        'elastic.user.attributes.',
        'elastic.user.attributes.bad',
    ]) {
        assert.ok(!(key in loaded.user), key);
    }
    assert.deepEqual(loaded.attributes, {'elastic.attributes.brand': 'acme'});
});

test('ContextStore - a stored identity without user.id is dropped', () => {
    const storage = fakeStorage();
    seed(storage, {
        sessionId: 's-1',
        user: {'user.email': 'ada@example.com'},
        attributes: {'elastic.attributes.brand': 'acme'},
    });
    assert.deepEqual(new ContextStore(storage).load('s-1'), {
        user: {},
        attributes: {'elastic.attributes.brand': 'acme'},
    });
});

test('ContextStore - never throws when storage fails', () => {
    const throwing = /** @type {Storage} */ (
        /** @type {unknown} */ ({
            getItem() {
                throw new Error('blocked');
            },
            setItem() {
                throw new Error('blocked');
            },
            removeItem() {
                throw new Error('blocked');
            },
        })
    );
    const store = new ContextStore(throwing);
    assert.doesNotThrow(() => {
        store.save('s-1', {user: {}, attributes: {}});
        store.remove();
    });
    assert.strictEqual(store.load('s-1'), undefined);
});

test('UserManager - persists changes once bound to a session', () => {
    const storage = fakeStorage();
    const manager = new UserManager({store: new ContextStore(storage)});
    manager.setUser({id: 'u-1'});
    assert.strictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);

    manager.startSession('s-1');
    manager.setAttributes({brand: 'acme'});

    const reloaded = new UserManager({store: new ContextStore(storage)});
    reloaded.startSession('s-1');
    assert.deepEqual(reloaded.getAttributes(), {
        'user.id': 'u-1',
        'elastic.attributes.brand': 'acme',
    });
});

test('UserManager - clearing removes the persisted data', () => {
    const storage = fakeStorage();
    const manager = new UserManager({store: new ContextStore(storage)});
    manager.startSession('s-1');
    manager.setUser({id: 'u-1'});
    manager.setAttributes({brand: 'acme'});

    manager.clearUser();
    const afterUser = new UserManager({store: new ContextStore(storage)});
    afterUser.startSession('s-1');
    assert.deepEqual(afterUser.getAttributes(), {
        'elastic.attributes.brand': 'acme',
    });

    manager.clearAttributes();
    assert.strictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);
});

test('UserManager - state of another session is not restored and is dropped', () => {
    const storage = fakeStorage();
    const first = new UserManager({store: new ContextStore(storage)});
    first.startSession('s-1');
    first.setUser({id: 'u-1'});

    const next = new UserManager({store: new ContextStore(storage)});
    next.startSession('s-2');
    assert.deepEqual(next.getAttributes(), {});
    assert.strictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);
});

test('UserManager - state set before the session starts wins over the stored one', () => {
    const storage = fakeStorage();
    const first = new UserManager({store: new ContextStore(storage)});
    first.startSession('s-1');
    first.setUser({id: 'old'});

    const next = new UserManager({store: new ContextStore(storage)});
    next.setUser({id: 'new'});
    next.startSession('s-1');
    assert.deepEqual(next.getAttributes(), {'user.id': 'new'});

    const check = new UserManager({store: new ContextStore(storage)});
    check.startSession('s-1');
    assert.deepEqual(check.getAttributes(), {'user.id': 'new'});
});

test('UserManager - a rotated session keeps the state in memory and persists it for the new session', () => {
    const storage = fakeStorage();
    const manager = new UserManager({store: new ContextStore(storage)});
    manager.startSession('s-1');
    manager.setUser({id: 'u-1'});

    manager.endSession();
    assert.strictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);
    assert.deepEqual(manager.getAttributes(), {'user.id': 'u-1'});

    manager.startSession('s-2');
    const reloaded = new UserManager({store: new ContextStore(storage)});
    reloaded.startSession('s-2');
    assert.deepEqual(reloaded.getAttributes(), {'user.id': 'u-1'});
});

test('UserManager - changes after the session ended are not persisted', () => {
    const storage = fakeStorage();
    const manager = new UserManager({store: new ContextStore(storage)});
    manager.startSession('s-1');
    manager.endSession();
    manager.setUser({id: 'u-1'});
    assert.strictEqual(storage.getItem(CONTEXT_STORAGE_KEY), null);
});

test('UserManager - works in memory when writes fail', () => {
    const manager = new UserManager({
        store: new ContextStore(fakeStorage({failWrites: true})),
    });
    manager.startSession('s-1');
    manager.setUser({id: 'u-1'});
    manager.setAttributes({brand: 'acme'});
    assert.deepEqual(manager.getAttributes(), {
        'user.id': 'u-1',
        'elastic.attributes.brand': 'acme',
    });
});

test('UserManager - dispose clears memory but leaves the persisted state', () => {
    const storage = fakeStorage();
    const manager = new UserManager({store: new ContextStore(storage)});
    manager.startSession('s-1');
    manager.setUser({id: 'u-1'});

    manager.dispose();
    manager.setUser({id: 'u-2'});
    manager.clearUser();
    assert.deepEqual(manager.getAttributes(), {});

    const reloaded = new UserManager({store: new ContextStore(storage)});
    reloaded.startSession('s-1');
    assert.deepEqual(reloaded.getAttributes(), {'user.id': 'u-1'});
});

test('UserManager - without a store nothing is persisted and sessions are harmless', () => {
    const manager = new UserManager();
    manager.startSession('s-1');
    manager.setUser({id: 'u-1'});
    manager.endSession();
    assert.deepEqual(manager.getAttributes(), {'user.id': 'u-1'});
});
