/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createSdkBus} from '../../lib/sdk/bus.js';

test('createSdkBus - delivers session events to subscribers', () => {
    const bus = createSdkBus();
    let starts = 0;
    let ends = 0;

    bus.subscribe('session:start', () => {
        starts += 1;
    });
    bus.subscribe('session:end', () => {
        ends += 1;
    });

    bus.publish('session:start', {
        id: 'a',
        startTimestamp: 1,
        sampled: true,
    });
    bus.publish('session:end', {
        id: 'a',
        startTimestamp: 1,
        sampled: true,
    });

    assert.strictEqual(starts, 1);
    assert.strictEqual(ends, 1);
});

test('createSdkBus - unsubscribe stops notifications', () => {
    const bus = createSdkBus();
    let count = 0;
    const unsub = bus.subscribe('session:start', () => {
        count += 1;
    });

    bus.publish('session:start', {
        id: 'a',
        startTimestamp: 1,
        sampled: true,
    });
    unsub();
    bus.publish('session:start', {
        id: 'b',
        startTimestamp: 2,
        sampled: true,
    });

    assert.strictEqual(count, 1);
});
