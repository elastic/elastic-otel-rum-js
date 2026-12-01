/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createReplayCapture} from '../../lib/replay/capture.js';
import {defaultReplayPrivacy, normalizeReplayConfig} from '../../lib/replay/config.js';
import {
    ATTR_REPLAY_EVENT_TYPE,
    ATTR_REPLAY_FORMAT,
    ATTR_REPLAY_SEGMENT_ID,
    ATTR_REPLAY_SEQUENCE,
    ATTR_REPLAY_TRIGGER,
    EVENT_REPLAY_EVENT,
    EVENT_REPLAY_START,
} from '../../lib/semconv.js';
import {UUID_V4, ensureSessionStorageWindow} from './session-utils.js';

ensureSessionStorageWindow();

/**
 * @typedef {Parameters<import('@opentelemetry/api').Logger['emit']>[0]} LogRecord
 */

/**
 * @param {{ enabled?: () => boolean }} [options]
 */
function mockLogger(options = {}) {
    /** @type {Array<LogRecord>} */
    const emits = [];
    return {
        emits,
        enabled: options.enabled ?? (() => true),
        /**
         * @param {LogRecord} record 
         */
        emit(record) {
            emits.push(record);
        },
    };
}

/**
 * @returns {{
 *      calls: number,
 *      onEvent: ((event: import('../../lib/replay/emit.js').ReplayRrwebEvent) => void) | undefined,
 *      stopCalls: number,
 *      lastRecordOptions: unknown,
 * }}
 */
function mockRecorderFactory() {
    /** @type {(evt: any) => void} */
    let onEvent;
    let calls = 0;
    let stopCalls = 0;
    /** @type {unknown} */
    let lastRecordOptions;
    const factory = (recordOptions) => {
        calls += 1;
        lastRecordOptions = recordOptions;
        return {
            start(emit) {
                onEvent = emit;
            },
            stop() {
                stopCalls += 1;
            },
        };
    };
    return {
        factory,
        get calls() {
            return calls;
        },
        get stopCalls() {
            return stopCalls;
        },
        get lastRecordOptions() {
            return lastRecordOptions;
        },
        /**
         * @param {any} event
         */
        emitEvent(event) {
            onEvent?.(event);
        },
    };
}

test('createReplayCapture does not start recorder when disabled', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: false});
    const capture = createReplayCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    assert.strictEqual(recorder.calls, 0);
    assert.strictEqual(logger.emits.length, 0);
});

test('createReplayCapture emits start then events with monotonic sequence', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = createReplayCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    assert.strictEqual(recorder.calls, 1);
    assert.ok(recorder.lastRecordOptions);
    assert.strictEqual(logger.emits.length, 0);

    const event0 = {type: 4, timestamp: 1_000, data: {href: 'https://example.test/'}};
    const event1 = {type: 3, timestamp: 1_010, data: {source: 1}};

    recorder.emitEvent(event0);
    recorder.emitEvent(event1);

    assert.strictEqual(logger.emits.length, 3);

    const [start, first, second] = logger.emits;
    assert.strictEqual(start.eventName, EVENT_REPLAY_START);
    assert.strictEqual(start.timestamp, event0.timestamp);
    assert.strictEqual(start.body, undefined);
    assert.match(start.attributes[ATTR_REPLAY_SEGMENT_ID], UUID_V4);
    assert.strictEqual(start.attributes[ATTR_REPLAY_TRIGGER], 'sampled');
    assert.strictEqual(start.attributes[ATTR_REPLAY_FORMAT], 'rrweb/2');

    assert.strictEqual(first.eventName, EVENT_REPLAY_EVENT);
    assert.strictEqual(first.body, JSON.stringify(event0));
    assert.strictEqual(
        first.attributes[ATTR_REPLAY_SEGMENT_ID],
        start.attributes[ATTR_REPLAY_SEGMENT_ID]
    );
    assert.strictEqual(first.attributes[ATTR_REPLAY_SEQUENCE], 0);
    assert.strictEqual(first.attributes[ATTR_REPLAY_EVENT_TYPE], 4);

    assert.strictEqual(second.attributes[ATTR_REPLAY_SEQUENCE], 1);
    assert.strictEqual(second.attributes[ATTR_REPLAY_EVENT_TYPE], 3);
    assert.strictEqual(second.timestamp, event1.timestamp);
});

test('createReplayCapture respects logger.enabled', () => {
    const logger = mockLogger({enabled: () => false});
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = createReplayCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    recorder.emitEvent({type: 2, timestamp: 500});
    assert.strictEqual(logger.emits.length, 0);
});

test('createReplayCapture stop tears down recorder', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = createReplayCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    capture.stop();
    assert.strictEqual(recorder.stopCalls, 1);
    recorder.emitEvent({type: 2, timestamp: 100});
    assert.strictEqual(logger.emits.length, 0);
});

test('createReplayCapture passes privacy options to recorder factory', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const privacy = {
        ...defaultReplayPrivacy(),
        maskAllInputs: false,
        blockClass: 'secret',
    };
    const config = normalizeReplayConfig({enabled: true, privacy});
    const capture = createReplayCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    assert.strictEqual(recorder.lastRecordOptions?.maskAllInputs, false);
    assert.strictEqual(recorder.lastRecordOptions?.blockClass, 'secret');
});

test('createReplayCapture start again begins a new segment', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = createReplayCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    recorder.emitEvent({type: 2, timestamp: 100});
    const firstSegmentId = logger.emits[0].attributes[ATTR_REPLAY_SEGMENT_ID];

    capture.start();
    recorder.emitEvent({type: 2, timestamp: 200});
    const newStart = logger.emits[2];
    assert.notStrictEqual(
        newStart.attributes[ATTR_REPLAY_SEGMENT_ID],
        firstSegmentId
    );
    assert.strictEqual(logger.emits[3].attributes[ATTR_REPLAY_SEQUENCE], 0);
});