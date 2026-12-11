/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {REPLAY_SCOPE_NAME} from '../../lib/semconv.js';
import {isReplayLog} from '../../lib/replay/log-record.js';
import {createFilteredLogRecordProcessor} from '../../lib/sdk/processors.js';

test('createFilteredLogRecordProcessor - delegates when predicate matches', () => {
    const onEmit = mock.fn(() => undefined);
    const inner = {onEmit};
    const processor = createFilteredLogRecordProcessor(
        isReplayLog,
        /** @type {any} */ (inner)
    );
    /** @type {any} */
    const record = {instrumentationScope: {name: REPLAY_SCOPE_NAME}};

    processor.onEmit(record);
    assert.strictEqual(onEmit.mock.callCount(), 1);
    assert.strictEqual(onEmit.mock.calls[0].arguments[0], record);
});

test('createFilteredLogRecordProcessor - skips when predicate is false', () => {
    const onEmit = mock.fn(() => undefined);
    const inner = {onEmit};
    const processor = createFilteredLogRecordProcessor(
        isReplayLog,
        /** @type {any} */ (inner)
    );
    /** @type {any} */
    const record = {instrumentationScope: {name: 'other'}};

    processor.onEmit(record);
    assert.strictEqual(onEmit.mock.callCount(), 0);
});
