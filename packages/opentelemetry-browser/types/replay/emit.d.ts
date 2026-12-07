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
export function buildReplayStartRecord({ segmentId, timestampMs, trigger, format, observedMs, }: {
    segmentId: string;
    timestampMs: number;
    trigger?: string | undefined;
    format?: string | undefined;
    observedMs?: number | undefined;
}): ReplayBuiltLogRecord;
/**
 * @param {Object} options
 * @param {string} options.segmentId
 * @param {number} options.sequence
 * @param {ReplayRrwebEvent} options.event
 * @param {number} [options.observedMs]
 * @returns {ReplayBuiltLogRecord}
 */
export function buildReplayEventRecord({ segmentId, sequence, event, observedMs, }: {
    segmentId: string;
    sequence: number;
    event: ReplayRrwebEvent;
    observedMs?: number | undefined;
}): ReplayBuiltLogRecord;
export const DEFAULT_REPLAY_FORMAT: "rrweb/2";
export type ReplayRrwebEvent = {
    /**
     * rrweb EventType
     */
    type: number;
    /**
     * epoch ms
     */
    timestamp: number;
    data?: unknown;
};
export type ReplayBuiltLogRecord = {
    eventName: string;
    attributes: import("@opentelemetry/api").Attributes;
    body?: string | undefined;
    /**
     * rrweb time, epoch ms (for `Logger.emit`)
     */
    timestamp: number;
    /**
     * epoch ms when the SDK built the record
     */
    observedTimestamp?: number | undefined;
};
