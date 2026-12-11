/**
 * Span processor that proxies the methos to the ones in the array.
 * It keeps the array reference so processors can grow or shrink.
 * @param {import('@opentelemetry/sdk-trace').SpanProcessor[]} processors
 * @returns {import('@opentelemetry/sdk-trace').SpanProcessor}
 */
export function createSdkSpanProcessor(processors: import("@opentelemetry/sdk-trace").SpanProcessor[]): import("@opentelemetry/sdk-trace").SpanProcessor;
/**
 * Returns a Span processor that proxies the methos to the ones in the array.
 * It keeps the array reference so processors can grow or shrink
 * @param {import('@opentelemetry/sdk-logs').LogRecordProcessor[]} processors
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor}
 */
export function createSdkLogRecordProcessor(processors: import("@opentelemetry/sdk-logs").LogRecordProcessor[]): import("@opentelemetry/sdk-logs").LogRecordProcessor;
