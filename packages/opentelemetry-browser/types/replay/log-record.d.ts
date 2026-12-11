/**
 * @param {import('@opentelemetry/sdk-logs').ReadableLogRecord | import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord
 * @returns {boolean}
 */
export function isReplayLog(logRecord: import("@opentelemetry/sdk-logs").ReadableLogRecord | import("@opentelemetry/sdk-logs").ReadWriteLogRecord): boolean;
