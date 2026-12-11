/**
 * OTLP batch export processor for logs. Used when `exportConfig` is omitted from
 * `startLogsSdk` so export is fully controlled by EDOT processor pipelines.
 *
 * @param {string} url logs OTLP endpoint
 * @param {Record<string, string> | undefined} headers
 * @param {import('@opentelemetry/sdk-logs').BatchLogRecordProcessorOptions} [batchProcessorConfig]
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor}
 */
export function createOtlpBatchLogRecordProcessor(url: string, headers: Record<string, string> | undefined, batchProcessorConfig?: import("@opentelemetry/sdk-logs").BatchLogRecordProcessorOptions): import("@opentelemetry/sdk-logs").LogRecordProcessor;
/**
 * @param {string} url traces OTLP endpoint
 * @param {Record<string, string> | undefined} headers
 * @param {import('@opentelemetry/sdk-trace').BatchSpanProcessorOptions} [batchProcessorConfig]
 * @returns {import('@opentelemetry/sdk-trace').SpanProcessor}
 */
export function createOtlpBatchSpanProcessor(url: string, headers: Record<string, string> | undefined, batchProcessorConfig?: import("@opentelemetry/sdk-trace").BatchSpanProcessorOptions): import("@opentelemetry/sdk-trace").SpanProcessor;
