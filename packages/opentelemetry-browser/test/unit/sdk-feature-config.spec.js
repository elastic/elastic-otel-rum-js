/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {resolveFeatureConfig} from '../../lib/sdk/feature-config.js';

test('resolveFeatureConfig - returns session config for the sessions feature', () => {
    const session = {sampleRate: 0.5};
    assert.strictEqual(resolveFeatureConfig('sessions', {session}), session);
});

test('resolveFeatureConfig - returns undefined for an unknown feature', () => {
    assert.strictEqual(
        resolveFeatureConfig('unknown', {session: {sampleRate: 1}}),
        undefined
    );
});
