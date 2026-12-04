/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
    ATTR_REPLAY_EVENT_TYPE,
    ATTR_REPLAY_FORMAT,
    ATTR_REPLAY_SEGMENT_ID,
    ATTR_REPLAY_SEQUENCE,
    ATTR_REPLAY_TRIGGER,
    EVENT_REPLAY_EVENT,
    EVENT_REPLAY_START,
} from '../semconv.js';

export const DEFAULT_REPLAY_FORMAT = 'rrweb/2';

/**
 * @typedef {Object} ReplayRrwebEvent
 * @property {number} type rrweb EventType
 * @property {number} timestamp epoch ms
 * @property {unknown} [data]
 */

/**
 * @typedef {Object} ReplayBuiltLogRecord
 * @property {string} eventName
 * @property {import('@opentelemetry/api').Attributes} attributes
 * @property {string} [body]
 * @property {number} timestamp rrweb time, epoch ms (for `Logger.emit`)
 * @property {number} [observedTimestamp] epoch ms when the SDK built the record
 */

/**
 * @param {Object} options
 * @param {string} options.segmentId
 * @param {number} options.timestampMs first rrweb event time in the segment
 * @param {string} [options.trigger]
 * @param {string} [options.format]
 * @param {number} [options.observedMs]
 * @returns {ReplayBuiltLogRecord}
 */
export function buildReplayStartRecord({
    segmentId,
    timestampMs,
    trigger = 'sampled',
    format = DEFAULT_REPLAY_FORMAT,
    observedMs,
}) {
    /** @type {ReplayBuiltLogRecord} */
    const record = {
        eventName: EVENT_REPLAY_START,
        attributes: {
            [ATTR_REPLAY_SEGMENT_ID]: segmentId,
            [ATTR_REPLAY_TRIGGER]: trigger,
            [ATTR_REPLAY_FORMAT]: format,
        },
        timestamp: timestampMs,
    };
    if (observedMs !== undefined) {
        record.observedTimestamp = observedMs;
    }
    return record;
}

/**
 * @param {Object} options
 * @param {string} options.segmentId
 * @param {number} options.sequence
 * @param {ReplayRrwebEvent} options.event
 * @param {number} [options.observedMs]
 * @returns {ReplayBuiltLogRecord}
 */
export function buildReplayEventRecord({
    segmentId,
    sequence,
    event,
    observedMs,
}) {
    /** @type {ReplayBuiltLogRecord} */
    const record = {
        eventName: EVENT_REPLAY_EVENT,
        body: JSON.stringify(event),
        attributes: {
            [ATTR_REPLAY_SEGMENT_ID]: segmentId,
            [ATTR_REPLAY_SEQUENCE]: sequence,
            [ATTR_REPLAY_EVENT_TYPE]: event.type,
        },
        timestamp: event.timestamp,
    };
    if (observedMs !== undefined) {
        record.observedTimestamp = observedMs;
    }
    return record;
}
