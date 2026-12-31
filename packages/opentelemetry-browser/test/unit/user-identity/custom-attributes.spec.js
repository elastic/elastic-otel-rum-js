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
import {captureWarnings} from './test-utils.js';

test('UserManager - setAttributes stamps keys with the elastic.attributes. prefix', () => {
    const manager = new UserManager();
    manager.setAttributes({
        brand: 'acme-outlet',
        region: 'eu-west',
        beta: true,
    });
    assert.deepEqual(manager.getAttributes(), {
        'elastic.attributes.brand': 'acme-outlet',
        'elastic.attributes.region': 'eu-west',
        'elastic.attributes.beta': true,
    });
});

test('UserManager - setAttributes works without a user and does not affect one', () => {
    const manager = new UserManager();
    manager.setUser({id: 'u-1', attributes: {plan: 'premium'}});
    manager.setAttributes({brand: 'acme'});
    assert.deepEqual(manager.getAttributes(), {
        'user.id': 'u-1',
        'elastic.user.attributes.plan': 'premium',
        'elastic.attributes.brand': 'acme',
    });

    manager.clearUser();
    assert.deepEqual(manager.getAttributes(), {
        'elastic.attributes.brand': 'acme',
    });
});

test('UserManager - setAttributes replaces the previous attributes', () => {
    const manager = new UserManager();
    manager.setAttributes({brand: 'acme', region: 'eu-west'});
    manager.setAttributes({region: 'us-east'});
    assert.deepEqual(manager.getAttributes(), {
        'elastic.attributes.region': 'us-east',
    });
});

test('UserManager - setUser and clearUser leave the attributes alone', () => {
    const manager = new UserManager();
    manager.setAttributes({brand: 'acme'});
    manager.setUser({id: 'u-1'});
    manager.setUser({id: 'u-2'});
    manager.clearUser();
    assert.deepEqual(manager.getAttributes(), {
        'elastic.attributes.brand': 'acme',
    });
});

test('UserManager - clearAttributes removes only the custom attributes', () => {
    const manager = new UserManager();
    manager.setUser({id: 'u-1'});
    manager.setAttributes({brand: 'acme'});
    manager.clearAttributes();
    assert.deepEqual(manager.getAttributes(), {'user.id': 'u-1'});
});

test('UserManager - setAttributes with an empty object clears the attributes', () => {
    const manager = new UserManager();
    manager.setAttributes({brand: 'acme'});
    manager.setAttributes({});
    assert.deepEqual(manager.getAttributes(), {});
});

test('UserManager - setAttributes ignores a non-object and keeps the previous attributes', () => {
    const manager = new UserManager();
    manager.setAttributes({brand: 'acme'});
    const warnings = captureWarnings(() => {
        manager.setAttributes(/** @type {any} */ (null));
        manager.setAttributes(/** @type {any} */ (['brand']));
        manager.setAttributes(/** @type {any} */ ('brand'));
    });
    assert.strictEqual(warnings.length, 3);
    assert.deepEqual(manager.getAttributes(), {
        'elastic.attributes.brand': 'acme',
    });
});

test('UserManager - setAttributes drops invalid values and empty keys, warning with the keys only', () => {
    const manager = new UserManager();
    const warnings = captureWarnings(() =>
        manager.setAttributes(
            /** @type {any} */ ({
                ok: 'yes',
                empty: '',
                nan: NaN,
                inf: Infinity,
                nested: {secret: 'value'},
                list: ['a'],
                nothing: null,
                '': 'no key',
                zero: 0,
                off: false,
            })
        )
    );
    assert.deepEqual(manager.getAttributes(), {
        'elastic.attributes.ok': 'yes',
        'elastic.attributes.zero': 0,
        'elastic.attributes.off': false,
    });
    assert.strictEqual(warnings.length, 1);
    for (const key of ['empty', 'nan', 'inf', 'nested', 'list', 'nothing']) {
        assert.ok(warnings[0].includes(key), key);
    }
    assert.ok(!warnings[0].includes('value'), 'values must not be logged');
});

test('UserManager - setAttributes keeps the first 20 attributes and truncates long strings', () => {
    const manager = new UserManager();
    /** @type {Record<string, string>} */
    const input = {};
    for (let i = 0; i < MAX_USER_ATTRIBUTES + 3; i++) {
        input[`k${i}`] = 'v';
    }
    input.k0 = 'x'.repeat(MAX_USER_VALUE_LENGTH + 10);
    const warnings = captureWarnings(() => manager.setAttributes(input));

    const attributes = manager.getAttributes();
    assert.strictEqual(Object.keys(attributes).length, MAX_USER_ATTRIBUTES);
    assert.strictEqual(
        attributes['elastic.attributes.k0'],
        'x'.repeat(MAX_USER_VALUE_LENGTH)
    );
    assert.ok(warnings[0].includes('k20') && warnings[0].includes('k22'));
});

test('UserManager - the limit on custom attributes is per set', () => {
    const manager = new UserManager();
    /** @type {Record<string, string>} */
    const custom = {};
    for (let i = 0; i < MAX_USER_ATTRIBUTES; i++) {
        custom[`k${i}`] = 'v';
    }
    manager.setUser({id: 'u-1', attributes: custom});
    manager.setAttributes(custom);
    assert.strictEqual(
        Object.keys(manager.getAttributes()).length,
        1 + 2 * MAX_USER_ATTRIBUTES
    );
});

test('UserManager - attributes handed out are frozen', () => {
    const manager = new UserManager();
    manager.setAttributes({brand: 'acme'});
    assert.ok(Object.isFrozen(manager.getAttributes()));
});
