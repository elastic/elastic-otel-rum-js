/**
 * Span processor that proxies the methos to the ones in the array.
 * It keeps the array reference so processors can grow or shrink.
 * @param {import('@opentelemetry/sdk-trace').SpanProcessor[]} processors
 * @returns {import('@opentelemetry/sdk-trace').SpanProcessor}
 */
export function createSdkSpanProcessor(processors: import("@opentelemetry/sdk-trace").SpanProcessor[]): import("@opentelemetry/sdk-trace").SpanProcessor;
/**
 * Runs `processor` only when `predicate(logRecord)` is true.
 *
 * @param {(logRecord: import('@opentelemetry/sdk-logs').ReadWriteLogRecord) => boolean} predicate
 * @param {import('@opentelemetry/sdk-logs').LogRecordProcessor} processor
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor}
 */
export function createFilteredLogRecordProcessor(predicate: (logRecord: import("@opentelemetry/sdk-logs").ReadWriteLogRecord) => boolean, processor: import("@opentelemetry/sdk-logs").LogRecordProcessor): import("@opentelemetry/sdk-logs").LogRecordProcessor;
/**
 * Log record processor that proxies `onEmit` to the processors in the array.
 * It keeps the array reference so processors can grow or shrink.
 * @param {import('@opentelemetry/sdk-logs').LogRecordProcessor[]} processors
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor}
 */
export function createSdkLogRecordProcessor(processors: import("@opentelemetry/sdk-logs").LogRecordProcessor[]): import("@opentelemetry/sdk-logs").LogRecordProcessor;
