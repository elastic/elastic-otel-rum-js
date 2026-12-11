/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {isReplayLog} from '../../lib/replay/log-record.js';
import {REPLAY_SCOPE_NAME} from '../../lib/semconv.js';

test('isReplayLog - true for replay instrumentation scope', () => {
    assert.strictEqual(
        // @ts-expect-error - we do not need a full log record
        isReplayLog({
            instrumentationScope: {name: REPLAY_SCOPE_NAME},
        }),
        true
    );
});

test('isReplayLog - false for other scopes', () => {
    assert.strictEqual(
        // @ts-expect-error - we do not need a full log record
        isReplayLog({
            instrumentationScope: {
                name: '@elastic/opentelemetry-browser',
            },
        }),
        false
    );
});
