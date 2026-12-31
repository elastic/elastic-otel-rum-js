/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {NOOP_USER_API} from '../../../lib/user-identity/feature.js';
import {createUserApi} from '../../../lib/user-identity/api.js';
import {UserManager} from '../../../lib/user-identity/manager.js';

test('createUserApi - delegates to the manager and is a no-op without one', () => {
    const manager = new UserManager();
    const api = createUserApi(() => manager);
    api.setUser({id: 'u-1'});
    assert.deepEqual(manager.getAttributes(), {'user.id': 'u-1'});
    api.clearUser();
    assert.deepEqual(manager.getAttributes(), {});

    api.setAttributes({brand: 'acme'});
    assert.deepEqual(manager.getAttributes(), {
        'elastic.attributes.brand': 'acme',
    });
    api.clearAttributes();
    assert.deepEqual(manager.getAttributes(), {});

    assert.doesNotThrow(() => {
        NOOP_USER_API.setUser({id: 'u-1'});
        NOOP_USER_API.clearUser();
        NOOP_USER_API.setAttributes({brand: 'acme'});
        NOOP_USER_API.clearAttributes();
    });
});

test('createUserApi - resolves the manager lazily through the getter', () => {
    const live = new UserManager();
    /** @type {UserManager | undefined} */
    let manager;
    const api = createUserApi(() => manager);

    assert.doesNotThrow(() => {
        api.setUser({id: 'u-1'});
        api.clearUser();
    });

    manager = live;
    api.setUser({id: 'u-2', email: 'a@example.com'});
    assert.deepEqual(live.getAttributes(), {
        'user.id': 'u-2',
        'user.email': 'a@example.com',
    });

    manager = undefined;
    api.setUser({id: 'u-3'});
    assert.deepEqual(live.getAttributes(), {
        'user.id': 'u-2',
        'user.email': 'a@example.com',
    });
});
