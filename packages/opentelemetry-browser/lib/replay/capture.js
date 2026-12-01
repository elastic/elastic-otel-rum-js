/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

import {generateUUID} from '../session/id.js';
import {buildReplayEventRecord, buildReplayStartRecord} from './emit.js';
import {resolveRrwebRecordOptions} from './privacy.js';

/** @typedef {import('./emit.js').ReplayRrwebEvent} ReplayRrwebEvent */
/** @typedef {import('./emit.js').ReplayBuiltLogRecord} ReplayBuiltLogRecord */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */

/**
 * @typedef {Object} ReplayRecorder
 * @property {(onEvent: (event: ReplayRrwebEvent) => void) => void} start
 * @property {() => void} stop
 */

/**
 * @typedef {(recordOptions: ReturnType<typeof resolveRrwebRecordOptions>) => ReplayRecorder} ReplayRecorderFactory
 */

/**
 * @typedef {Object} ReplayCapture
 * @property {() => void} start
 * @property {() => void} stop
 */

/**
 * @param {import('@opentelemetry/api').Logger} logger
 * @param {ReplayBuiltLogRecord} record
 */
function emitReplayRecord(logger, record) {
    try {
        if (logger.enabled?.() === false) {
            return;
        }
        logger.emit({
            eventName: record.eventName,
            attributes: record.attributes,
            body: record.body,
            timestamp: record.timestamp,
            observedTimestamp: record.observedTimestamp,
        });
    } catch (err) {
        diag.warn(`Failed to emit ${record.eventName}: ${err}`);
    }
}

/**
 * @param {Object} options
 * @param {import('@opentelemetry/api').Logger} options.logger
 * @param {NormalizedReplayConfig} options.config
 * @param {ReplayRecorderFactory} options.recorderFactory
 * @returns {ReplayCapture}
 */
export function createReplayCapture({logger, config, recorderFactory}) {
    /** @type {ReplayRecorder | undefined} */
    let recorder;
    /** @type {string | undefined} */
    let segmentId;
    let sequence = 0;
    let startEmitted = false;

    /** @param {ReplayRrwebEvent} event */
    const onRrwebEvent = (event) => {
        if (!segmentId) {
            return;
        }
        const observedMs = Date.now();
        if (!startEmitted) {
            startEmitted = true;
            emitReplayRecord(
                logger,
                buildReplayStartRecord({
                    segmentId,
                    timestampMs: event.timestamp,
                    observedMs,
                })
            );
        }
        emitReplayRecord(
            logger,
            buildReplayEventRecord({
                segmentId,
                sequence,
                event,
                observedMs,
            })
        );
        sequence += 1;
    };

    return {
        start() {
            if (!config.enabled) {
                return;
            }
            recorder?.stop();
            segmentId = generateUUID();
            sequence = 0;
            startEmitted = false;
            const recordOptions = resolveRrwebRecordOptions(config.privacy);
            recorder = recorderFactory(recordOptions);
            recorder.start(onRrwebEvent);
        },
        stop() {
            recorder?.stop();
            recorder = undefined;
            segmentId = undefined;
        },
    };
}
