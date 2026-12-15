/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {logs} from '@opentelemetry/api';

import {createReplayCapture} from '../../lib/replay/capture.js';
import {
    defaultReplayPrivacy,
    normalizeReplayConfig,
} from '../../lib/replay/config.js';
import {resolveRrwebRecordOptions} from '../../lib/replay/privacy.js';
import {patchLoggerEmit} from '../../lib/sdk/logger-patch.js';
import {createSdkLogSampler} from '../../lib/sdk/sampler.js';
import {shouldExportSessionTelemetry} from '../../lib/session/telemetry.js';
import {
    ATTR_REPLAY_EVENT_TYPE,
    ATTR_REPLAY_FORMAT,
    ATTR_REPLAY_SEGMENT_ID,
    ATTR_REPLAY_SEQUENCE,
    ATTR_REPLAY_TRIGGER,
    EVENT_REPLAY_EVENT,
    EVENT_REPLAY_START,
    REPLAY_SCOPE_NAME,
} from '../../lib/semconv.js';
import {EDOT_VERSION} from '../../lib/version.js';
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
 * @param {{ sampled?: boolean, exportsWithoutSession?: boolean, session?: unknown }} [opts]
 */
function mockSessionManager(opts = {}) {
    const sampled = opts.sampled ?? true;
    const session = opts.session ?? {id: 'session-1', sampled, samplingRate: 1};
    return {
        getSession: () => /** @type {any} */ (session),
        exportsWithoutSession: () => opts.exportsWithoutSession ?? false,
    };
}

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

/**
 * @param {ReplayCaptureTestLogger} logger
 * @returns {import('@opentelemetry/api').LoggerProvider}
 */
function mockLoggerProvider(logger) {
    return {
        getLogger(name, version) {
            if (name === REPLAY_SCOPE_NAME && version === EDOT_VERSION) {
                return /** @type {any} */ (logger);
            }
            throw new Error(
                `unexpected getLogger(${String(name)}, ${String(version)})`
            );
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
    return record.attributes;
}

/**
 * @param {Object} input
 * @param {import('../../lib/replay/types.js').NormalizedReplayConfig} input.config
 * @param {MockReplayer['factory']} input.recorderFactory
 * @param {ReplayCaptureTestLogger} [input.logger]
 * @param {import('@opentelemetry/api').LoggerProvider} [input.loggerProvider]
 * @param {ReturnType<typeof mockSessionManager>} [input.sessionManager]
 */
function startCapture(input) {
    const sessionManager =
        input.sessionManager ?? mockSessionManager({sampled: true});
    const loggerProvider =
        input.loggerProvider ??
        mockLoggerProvider(input.logger ?? mockLogger());
    return createReplayCapture({
        config: input.config,
        recorderFactory: input.recorderFactory,
        sessionManager: /** @type {any} */ (sessionManager),
        loggerProvider,
    });
}

test('createReplayCapture does not start recorder when disabled', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: false});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    assert.strictEqual(recorder.calls(), 0);
    assert.strictEqual(logger.emits.length, 0);
});

test('createReplayCapture does not start recorder when session is unsampled', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
        sessionManager: mockSessionManager({sampled: false}),
    });
    capture.start();
    assert.strictEqual(recorder.calls(), 0);
});

test('createReplayCapture start survives recorder.start throwing', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    let startThrows = true;
    const throwingFactory = (recordOptions) => {
        const built = recorder.factory(recordOptions);
        return {
            start() {
                if (startThrows) {
                    throw new Error('rrweb start failed');
                }
                built.start(() => {});
            },
            stop: () => built.stop(),
        };
    };
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: throwingFactory,
    });
    assert.doesNotThrow(() => capture.start());
    assert.strictEqual(logger.emits.length, 0);
    startThrows = false;
    assert.doesNotThrow(() => capture.start());
    assert.strictEqual(recorder.calls(), 2);
});

test('createReplayCapture emits start then events with monotonic sequence', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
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

test('createReplayCapture defers start until the logger is enabled', () => {
    let sampled = true;
    const logger = mockLogger({enabled: () => sampled});
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
        sessionManager: /** @type {any} */ ({
            getSession: () => ({id: 's', sampled, samplingRate: 1}),
            exportsWithoutSession: () => false,
        }),
    });
    capture.start();
    sampled = false;
    recorder.emitEvent({type: 4, timestamp: 1_000, data: {href: '/'}});
    assert.strictEqual(logger.emits.length, 0);
    sampled = true;
    recorder.emitEvent({type: 3, timestamp: 1_001, data: {source: 1}});
    assert.strictEqual(logger.emits.length, 2);
    assert.strictEqual(logger.emits[0].eventName, EVENT_REPLAY_START);
    assert.strictEqual(logger.emits[1].eventName, EVENT_REPLAY_EVENT);
    assert.strictEqual(
        requireAttributes(logger.emits[1])[ATTR_REPLAY_SEQUENCE],
        0
    );
});

test('createReplayCapture does not emit after session becomes unsampled', () => {
    let sampled = true;
    const logger = mockLogger({enabled: () => sampled});
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
        sessionManager: /** @type {any} */ ({
            getSession: () => ({id: 's', sampled, samplingRate: 1}),
            exportsWithoutSession: () => false,
        }),
    });
    capture.start();
    recorder.emitEvent({type: 2, timestamp: 500});
    assert.strictEqual(logger.emits.length, 2);
    sampled = false;
    recorder.emitEvent({type: 3, timestamp: 600});
    assert.strictEqual(logger.emits.length, 2);
});

test('createReplayCapture drops replay after endSession when session sampling is patched on EDOT logger provider', (t) => {
    const foreignEmit = mock.fn(() => undefined);
    const edotEmit = mock.fn(() => undefined);
    /** @type {{ id: string, sampled: boolean } | undefined} */
    let session = {id: 'session-1', sampled: true};
    const sessionManager = {
        getSession: () => session,
        exportsWithoutSession: () => false,
    };
    const sessionLogSampler = {
        // @ts-expect-error - session manager mock
        shouldSample: () => shouldExportSessionTelemetry(sessionManager),
    };

    /** Provider already on the page; patching only this one must not affect replay. */
    const foreignProvider = {
        getLogger() {
            return {emit: foreignEmit, enabled: () => true};
        },
    };
    const restoreForeignPatch = patchLoggerEmit(
        foreignProvider,
        createSdkLogSampler([sessionLogSampler])
    );

    const edotProvider = {
        getLogger(name, version) {
            assert.strictEqual(name, REPLAY_SCOPE_NAME);
            assert.strictEqual(version, EDOT_VERSION);
            return {emit: edotEmit, enabled: () => true};
        },
    };
    const restoreEdotPatch = patchLoggerEmit(
        edotProvider,
        createSdkLogSampler([sessionLogSampler])
    );

    t.after(() => {
        restoreForeignPatch();
        restoreEdotPatch();
        mock.reset();
    });

    assert.notStrictEqual(
        foreignProvider,
        logs.getLoggerProvider(),
        'global logger provider is a stand-in for a pre-existing foreign provider'
    );

    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        config,
        recorderFactory: recorder.factory,
        sessionManager: /** @type {any} */ (sessionManager),
        loggerProvider: /** @type {any} */ (edotProvider),
    });
    capture.start();
    recorder.emitEvent({
        type: 4,
        timestamp: 1_000,
        data: {href: 'https://example.test/'},
    });
    assert.strictEqual(edotEmit.mock.callCount(), 2);
    assert.strictEqual(foreignEmit.mock.callCount(), 0);

    session = undefined;
    recorder.emitEvent({type: 3, timestamp: 1_100, data: {source: 1}});
    assert.strictEqual(edotEmit.mock.callCount(), 2);
    assert.strictEqual(foreignEmit.mock.callCount(), 0);
});

test('createReplayCapture stop tears down recorder', async () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    await capture.stop();
    assert.strictEqual(recorder.stopCalls(), 1);
    recorder.emitEvent({type: 2, timestamp: 100});
    assert.strictEqual(logger.emits.length, 0);
});

test('createReplayCapture stop resolves when recorder.stop throws', async () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const throwingFactory = (recordOptions) => {
        const built = recorder.factory(recordOptions);
        return {
            ...built,
            stop() {
                throw new Error('recorder stop failed');
            },
        };
    };
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: throwingFactory,
    });
    capture.start();
    await assert.doesNotReject(async () => capture.stop());
});

test('createReplayCapture stop is idempotent', async () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    await capture.stop();
    await assert.doesNotReject(async () => capture.stop());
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
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    const recordOptions = recorder.lastRecordOptions();
    assert.ok(recordOptions);
    assert.strictEqual(recordOptions.maskAllInputs, false);
    assert.strictEqual(recordOptions.blockClass, 'secret');
});

test('createReplayCapture start again begins a new segment when session is sampled', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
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

test('createReplayCapture does not advance sequence when logger.emit throws', () => {
    const logger = mockLogger();
    const baseEmit = logger.emit.bind(logger);
    let failedSequenceOneOnce = false;
    /**
     * @param {EmitLogRecord} record
     */
    logger.emit = (record) => {
        if (
            record.eventName === EVENT_REPLAY_EVENT &&
            requireAttributes(record)[ATTR_REPLAY_SEQUENCE] === 1 &&
            !failedSequenceOneOnce
        ) {
            failedSequenceOneOnce = true;
            throw new Error('emit failed');
        }
        baseEmit(record);
    };
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    recorder.emitEvent({type: 4, timestamp: 1_000, data: {href: '/'}});
    recorder.emitEvent({type: 3, timestamp: 1_010, data: {source: 1}});
    recorder.emitEvent({type: 3, timestamp: 1_020, data: {source: 2}});
    assert.strictEqual(logger.emits.length, 3);
    const sequences = logger.emits
        .filter((e) => e.eventName === EVENT_REPLAY_EVENT)
        .map((e) => requireAttributes(e)[ATTR_REPLAY_SEQUENCE]);
    assert.deepStrictEqual(sequences, [0, 1]);
});

test('createReplayCapture retries start emit after logger.emit throws on start', () => {
    const logger = mockLogger();
    const baseEmit = logger.emit.bind(logger);
    let startEmitAttempts = 0;
    /**
     * @param {EmitLogRecord} record
     */
    logger.emit = (record) => {
        if (record.eventName === EVENT_REPLAY_START) {
            startEmitAttempts += 1;
            if (startEmitAttempts === 1) {
                throw new Error('start emit failed');
            }
        }
        baseEmit(record);
    };
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
    });
    capture.start();
    recorder.emitEvent({type: 4, timestamp: 1_000, data: {href: '/'}});
    recorder.emitEvent({type: 3, timestamp: 1_010, data: {source: 1}});
    assert.strictEqual(
        logger.emits.filter((e) => e.eventName === EVENT_REPLAY_START).length,
        1
    );
    assert.strictEqual(startEmitAttempts, 2);
});

test('createReplayCapture records when no session but exportsWithoutSession', () => {
    const logger = mockLogger();
    const recorder = mockRecorderFactory();
    const config = normalizeReplayConfig({enabled: true});
    const capture = startCapture({
        logger,
        config,
        recorderFactory: recorder.factory,
        sessionManager: mockSessionManager({
            session: undefined,
            exportsWithoutSession: true,
        }),
    });
    capture.start();
    assert.strictEqual(recorder.calls(), 1);
});
