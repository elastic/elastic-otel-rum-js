/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {
    buildReplayEventRecord,
    buildReplayStartRecord,
    DEFAULT_REPLAY_FORMAT,
    replayTimestampMsToHrTime,
} from '../../lib/replay/emit.js';
import {
    ATTR_REPLAY_EVENT_TYPE,
    ATTR_REPLAY_FORMAT,
    ATTR_REPLAY_SEGMENT_ID,
    ATTR_REPLAY_SEQUENCE,
    ATTR_REPLAY_TRIGGER,
    EVENT_REPLAY_EVENT,
    EVENT_REPLAY_START,
} from '../../lib/semconv.js';

const SEGMENT_ID = '9d8c7b6a-5e4f-4a3b-9c2d-1e0f9a8b7c6d';

test('replayTimestampMsToHrTime converts epoch ms to HrTime', () => {
    assert.deepStrictEqual(replayTimestampMsToHrTime(1_000), [1, 0]);
    assert.deepStrictEqual(replayTimestampMsToHrTime(1_793_551_234_567), [
        1_793_551_234,
        567_000_000,
    ]);
});

test('buildReplayStartRecord carries segment metadata and timestamps', () => {
    const timestampMs = 1_793_551_230_001;
    const observedMs = 1_793_551_230_050;
    const record = buildReplayStartRecord({
        segmentId: SEGMENT_ID,
        timestampMs,
        trigger: 'sampled',
        observedMs,
    });
    assert.strictEqual(record.eventName, EVENT_REPLAY_START);
    assert.strictEqual(record.body, undefined);
    assert.deepStrictEqual(record.attributes, {
        [ATTR_REPLAY_SEGMENT_ID]: SEGMENT_ID,
        [ATTR_REPLAY_TRIGGER]: 'sampled',
        [ATTR_REPLAY_FORMAT]: DEFAULT_REPLAY_FORMAT,
    });
    assert.strictEqual(record.timestamp, timestampMs);
    assert.deepStrictEqual(record.hrTime, replayTimestampMsToHrTime(timestampMs));
    assert.strictEqual(record.observedTimestamp, observedMs);
    assert.deepStrictEqual(
        record.observedHrTime,
        replayTimestampMsToHrTime(observedMs)
    );
});

test('buildReplayEventRecord json body and replay attributes', () => {
    const event = {
        type: 3,
        data: {source: 2, type: 2, id: 42},
        timestamp: 1_793_551_234_567,
    };
    const record = buildReplayEventRecord({
        segmentId: SEGMENT_ID,
        sequence: 57,
        event,
    });
    assert.strictEqual(record.eventName, EVENT_REPLAY_EVENT);
    assert.strictEqual(record.body, JSON.stringify(event));
    assert.deepStrictEqual(record.attributes, {
        [ATTR_REPLAY_SEGMENT_ID]: SEGMENT_ID,
        [ATTR_REPLAY_SEQUENCE]: 57,
        [ATTR_REPLAY_EVENT_TYPE]: 3,
    });
    assert.strictEqual(record.timestamp, event.timestamp);
    assert.deepStrictEqual(
        record.hrTime,
        replayTimestampMsToHrTime(event.timestamp)
    );
    assert.deepStrictEqual(JSON.parse(record.body), event);
});

test('buildReplayEventRecord omits chunk and packed attributes', () => {
    const record = buildReplayEventRecord({
        segmentId: SEGMENT_ID,
        sequence: 0,
        event: {type: 4, timestamp: 100, data: {href: 'https://shop.test/'}},
    });
    const keys = Object.keys(record.attributes);
    assert.ok(!keys.some((k) => k.includes('chunk')));
    assert.ok(!keys.some((k) => k.includes('packed')));
});