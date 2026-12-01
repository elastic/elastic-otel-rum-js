/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createReplayCapture} from '../../lib/replay/capture.js';
import {
    defaultReplayPrivacy,
    normalizeReplayConfig,
} from '../../lib/replay/config.js';
import {resolveRrwebRecordOptions} from '../../lib/replay/privacy.js';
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

/** @typedef {import('../../lib/replay/emit.js').ReplayRrwebEvent} ReplayRrwebEvent */
/** @typedef {import('@opentelemetry/api').LogRecord} EmitLogRecord */
/** @typedef {ReturnType<typeof resolveRrwebRecordOptions>} RrwebRecordOptions */

/**
 * @typedef {Object} ReplayCaptureTestLogger
 * @property {EmitLogRecord[]} emits
 * @property {() => boolean} enabled
 * @property {(record: EmitLogRecord) => void} emit
 */

/**
 * @typedef {Object} MockReplayer
 * @property {(recordOptions: RrwebRecordOptions) => {
 *     start: (emit: (event: ReplayRrwebEvent) => void) => void,
 *     stop: () => void,
 * }} factory
 * @property {() => number} calls
 * @property {() => number} stopCalls
 * @property {() => RrwebRecordOptions | undefined} lastRecordOptions
 * @property {(event: ReplayRrwebEvent) => void} emitEvent
 */

/**
 * @param {{ enabled?: () => boolean }} [options]
 * @returns {ReplayCaptureTestLogger}
 */
function mockLogger(options = {}) {
    /** @type {EmitLogRecord[]} */
    const emits = [];
    return {
        emits,
        enabled: options.enabled ?? (() => true),
        /**
         * @param {EmitLogRecord} record
         */
        emit(record) {
            emits.push(record);
        },
    };
}

/** @returns {MockReplayer} */
function mockRecorderFactory() {
    /** @type {((event: ReplayRrwebEvent) => void) | undefined} */
    let onEvent;
    let calls = 0;
    let stopCalls = 0;
    /** @type {RrwebRecordOptions | undefined} */
    let lastRecordOptions;
    /** @param {RrwebRecordOptions} recordOptions */
    const factory = (recordOptions) => {
        calls += 1;
        lastRecordOptions = recordOptions;
        return {
            /**
             * @param {(event: ReplayRrwebEvent) => void} emit
             */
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
        calls: () => calls,
        stopCalls: () => stopCalls,
        lastRecordOptions: () => lastRecordOptions,
        /**
         * @param {ReplayRrwebEvent} event
         */
        emitEvent(event) {
            onEvent?.(event);
        },
    };
}

/**
 * @param {EmitLogRecord} record
 * @returns {import('@opentelemetry/api').Attributes}
 */
function requireAttributes(record) {
    assert.ok(record.attributes);
    // @ts-expect-error - the assert above ensures attribs are defined
    return record.attributes;
}

/**
 * @param {ReplayCaptureTestLogger} logger
 * @param {import('../../lib/replay/types.js').NormalizedReplayConfig} config
 * @param {MockReplayer['factory']} recorderFactory
 */
function startCapture(logger, config, recorderFactory) {
    return createReplayCapture({logger, config, recorderFactory});
}

test('createReplayCapture does not start recorder when disabled', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: false});
    const capture = startCapture(logger, config, recorder.factory);
    capture.start();
    assert.strictEqual(recorder.calls(), 0);
    assert.strictEqual(logger.emits.length, 0);
});

test('createReplayCapture emits start then events with monotonic sequence', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture(logger, config, recorder.factory);
    capture.start();
    assert.strictEqual(recorder.calls(), 1);
    assert.ok(recorder.lastRecordOptions());
    assert.strictEqual(logger.emits.length, 0);

    /** @type {ReplayRrwebEvent} */
    const event0 = {
        type: 4,
        timestamp: 1_000,
        data: {href: 'https://example.test/'},
    };
    /** @type {ReplayRrwebEvent} */
    const event1 = {type: 3, timestamp: 1_010, data: {source: 1}};

    recorder.emitEvent(event0);
    recorder.emitEvent(event1);

    assert.strictEqual(logger.emits.length, 3);

    const start = /** @type {EmitLogRecord} */ (logger.emits[0]);
    const first = /** @type {EmitLogRecord} */ (logger.emits[1]);
    const second = /** @type {EmitLogRecord} */ (logger.emits[2]);

    const startAttrs = requireAttributes(start);
    const firstAttrs = requireAttributes(first);
    const secondAttrs = requireAttributes(second);

    assert.strictEqual(start.eventName, EVENT_REPLAY_START);
    assert.strictEqual(start.timestamp, event0.timestamp);
    assert.strictEqual(start.body, undefined);
    assert.match(String(startAttrs[ATTR_REPLAY_SEGMENT_ID]), UUID_V4);
    assert.strictEqual(startAttrs[ATTR_REPLAY_TRIGGER], 'sampled');
    assert.strictEqual(startAttrs[ATTR_REPLAY_FORMAT], 'rrweb/2');

    assert.strictEqual(first.eventName, EVENT_REPLAY_EVENT);
    assert.strictEqual(first.body, JSON.stringify(event0));
    assert.strictEqual(
        firstAttrs[ATTR_REPLAY_SEGMENT_ID],
        startAttrs[ATTR_REPLAY_SEGMENT_ID]
    );
    assert.strictEqual(firstAttrs[ATTR_REPLAY_SEQUENCE], 0);
    assert.strictEqual(firstAttrs[ATTR_REPLAY_EVENT_TYPE], 4);

    assert.strictEqual(secondAttrs[ATTR_REPLAY_SEQUENCE], 1);
    assert.strictEqual(secondAttrs[ATTR_REPLAY_EVENT_TYPE], 3);
    assert.strictEqual(second.timestamp, event1.timestamp);
});

test('createReplayCapture respects logger.enabled', () => {
    const logger = mockLogger({enabled: () => false});
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture(logger, config, recorder.factory);
    capture.start();
    recorder.emitEvent({type: 2, timestamp: 500});
    assert.strictEqual(logger.emits.length, 0);
});

test('createReplayCapture stop tears down recorder', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture(logger, config, recorder.factory);
    capture.start();
    capture.stop();
    assert.strictEqual(recorder.stopCalls(), 1);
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
    const capture = startCapture(logger, config, recorder.factory);
    capture.start();
    const recordOptions = recorder.lastRecordOptions();
    assert.ok(recordOptions);
    assert.strictEqual(recordOptions.maskAllInputs, false);
    assert.strictEqual(recordOptions.blockClass, 'secret');
});

test('createReplayCapture start again begins a new segment', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture(logger, config, recorder.factory);
    capture.start();
    recorder.emitEvent({type: 2, timestamp: 100});
    const firstEmit = /** @type {EmitLogRecord} */ (logger.emits[0]);
    const firstSegmentId = requireAttributes(firstEmit)[ATTR_REPLAY_SEGMENT_ID];

    capture.start();
    recorder.emitEvent({type: 2, timestamp: 200});
    const newStart = /** @type {EmitLogRecord} */ (logger.emits[2]);
    const fourthEmit = /** @type {EmitLogRecord} */ (logger.emits[3]);
    assert.notStrictEqual(
        requireAttributes(newStart)[ATTR_REPLAY_SEGMENT_ID],
        firstSegmentId
    );
    assert.strictEqual(requireAttributes(fourthEmit)[ATTR_REPLAY_SEQUENCE], 0);
});
