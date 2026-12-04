/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

import {patchLoggerProviderForSessionSampling} from '../session/logger-provider.js';
import {REPLAY_SCOPE_NAME} from '../semconv.js';
import {generateUUID} from '../session/id.js';
import {EDOT_VERSION} from '../version.js';
import {buildReplayEventRecord, buildReplayStartRecord} from './emit.js';
import {resolveRrwebRecordOptions} from './privacy.js';

/** @typedef {import('./emit.js').ReplayRrwebEvent} ReplayRrwebEvent */
/** @typedef {import('./emit.js').ReplayBuiltLogRecord} ReplayBuiltLogRecord */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('../session/manager.js').SessionManager} SessionManager */

/**
 * @typedef {Object} ReplayRecorder
 * @property {(onEvent: (event: ReplayRrwebEvent) => void) => void} start
 * @property {() => void} stop
 */

/**
 * @typedef {import('./types.js').RrwebRecordOptions} RrwebRecordOptions
 */

/**
 * @typedef {(recordOptions: RrwebRecordOptions) => ReplayRecorder} ReplayRecorderFactory
 */

/**
 * @typedef {Object} ReplayLogsSdk
 * @property {{ getLogger: Function }} loggerProvider
 * @property {() => Promise<void>} shutdown
 */

/**
 * @typedef {Object} ReplayCapture
 * @property {() => void} start
 * @property {() => Promise<void>} stop
 */

/**
 * @param {SessionManager} sessionManager
 * @returns {boolean}
 */
function shouldRecordReplay(sessionManager) {
    const session = sessionManager.getSession();
    return session ? session.sampled : sessionManager.exportsWithoutSession();
}

/**
 * @param {import('@opentelemetry/api').Logger} logger
 * @param {ReplayBuiltLogRecord} record
 * @returns {boolean} whether the record was emitted
 */
function emitReplayRecord(logger, record) {
    try {
        if (logger.enabled?.() === false) {
            return false;
        }
        logger.emit({
            eventName: record.eventName,
            attributes: record.attributes,
            body: record.body,
            timestamp: record.timestamp,
            observedTimestamp: record.observedTimestamp,
        });
        return true;
    } catch (err) {
        diag.warn(`Failed to emit ${record.eventName}: ${err}`);
        return false;
    }
}

/**
 * @param {Object} options
 * @param {NormalizedReplayConfig} options.config
 * @param {ReplayRecorderFactory} options.recorderFactory
 * @param {SessionManager} options.sessionManager
 * @param {ReplayLogsSdk} options.replayLogsSdk
 * @returns {ReplayCapture}
 */
export function createReplayCapture({
    config,
    recorderFactory,
    sessionManager,
    replayLogsSdk,
}) {
    const replayLoggerProvider = replayLogsSdk.loggerProvider;
    patchLoggerProviderForSessionSampling(replayLoggerProvider, sessionManager);
    const logger = replayLoggerProvider.getLogger(
        REPLAY_SCOPE_NAME,
        EDOT_VERSION
    );

    /** @type {ReplayRecorder | undefined} */
    let recorder;
    /** @type {string | undefined} */
    let segmentId;
    let sequence = 0;
    let startEmitted = false;
    let replayLogsShutDown = false;

    /** @param {ReplayRrwebEvent} event */
    const onRrwebEvent = (event) => {
        if (!segmentId) {
            return;
        }
        if (logger.enabled?.() === false) {
            return;
        }
        const observedMs = Date.now();
        if (!startEmitted) {
            /** @type {ReplayBuiltLogRecord | undefined} */
            let startRecord;
            try {
                startRecord = buildReplayStartRecord({
                    segmentId,
                    timestampMs: event.timestamp,
                    observedMs,
                });
            } catch (err) {
                diag.warn(`Failed to build replay start record: ${err}`);
            }
            if (startRecord && emitReplayRecord(logger, startRecord)) {
                startEmitted = true;
            }
        }
        /** @type {ReplayBuiltLogRecord | undefined} */
        let eventRecord;
        try {
            eventRecord = buildReplayEventRecord({
                segmentId,
                sequence,
                event,
                observedMs,
            });
        } catch (err) {
            diag.warn(`Failed to build replay event record: ${err}`);
        }
        if (eventRecord && emitReplayRecord(logger, eventRecord)) {
            sequence += 1;
        }
    };

    return {
        start() {
            if (!config.enabled) {
                return;
            }
            if (!shouldRecordReplay(sessionManager)) {
                return;
            }
            recorder?.stop();
            segmentId = generateUUID();
            sequence = 0;
            startEmitted = false;
            const recordOptions = resolveRrwebRecordOptions(config.privacy);
            recorder = recorderFactory(recordOptions);
            try {
                recorder.start(onRrwebEvent);
            } catch (err) {
                diag.warn(`Failed to start replay recorder: ${err}`);
                try {
                    recorder.stop();
                } catch {
                    // best effort
                }
                recorder = undefined;
                segmentId = undefined;
            }
        },
        stop() {
            try {
                recorder?.stop();
            } catch (err) {
                diag.warn(`Failed to stop replay recorder: ${err}`);
            }
            recorder = undefined;
            segmentId = undefined;
            if (replayLogsSdk && !replayLogsShutDown) {
                replayLogsShutDown = true;
                return replayLogsSdk.shutdown();
            }
            return Promise.resolve();
        },
    };
}
