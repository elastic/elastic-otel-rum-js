/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createActionFeature} from '../../../lib/action/feature.js';

test('createActionFeature - exposes addAction API', (t) => {
    const feature = createActionFeature();
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'action');
    assert.strictEqual(feature.components.traces, undefined);
    assert.strictEqual(feature.components.logs, undefined);
    assert.strictEqual(typeof feature.start, 'function');
    assert.strictEqual(typeof feature.shutdown, 'function');
    assert.strictEqual(typeof feature.api.addAction, 'function');
});

test('createActionFeature - shutdown disables addAction', () => {
    const feature = createActionFeature();
    assert.doesNotThrow(() => feature.api.addAction('test'));
    feature.shutdown();
    assert.doesNotThrow(() => feature.api.addAction('test'));
});
