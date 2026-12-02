/**
 * Returns a Sampler that checks all samplers in the array. It works like a logical
 * AND operation being record_and_sampled decision `true` and not record `false`
 * @param {import('@opentelemetry/sdk-trace').Sampler[]} samplers
 * @returns {import('@opentelemetry/sdk-trace').Sampler}
 */
export function createSdkTraceSampler(samplers: import("@opentelemetry/sdk-trace").Sampler[]): import("@opentelemetry/sdk-trace").Sampler;
/**
 * Feature-supplied log sampling policy. The browser SDK composes multiple {@link LogSampler}
 * values (logical AND via {@link createSdkLogSampler}) and enforces the result in
 * {@link import('./logger-patch.js').patchLoggerEmit}. OpenTelemetry Logs has no standard
 * sampler in the export pipeline yet; this type anticipates that model.
 *
 * **When it runs:** at API `Logger.emit` time, on the {@link import('@opentelemetry/api').LogRecord}
 * passed to `emit`. It does not gate `Logger.enabled()`.
 *
 * **Contract:** `shouldSample` receives the full log record. Implementations may ignore fields
 * today (e.g. session-wide on/off) but should accept `record` so per-event rules can be added later.
 * Return `true` to forward to the delegate `emit`, `false` to drop the record.
 *
 * **Loggers:** only instances returned from `logs.getLogger()` after `startBrowserSdk` applies
 * `patchLoggerEmit` are wrapped. Loggers cached before startup are not filtered.
 *
 * @typedef {Object} LogSampler
 * @property {(record: import('@opentelemetry/api').LogRecord) => boolean} shouldSample
 */
/**
 * Composes feature {@link LogSampler} policies. All must accept a record for it to be emitted.
 * @param {LogSampler[]} samplers
 * @returns {LogSampler}
 */
export function createSdkLogSampler(samplers: LogSampler[]): LogSampler;
/**
 * Feature-supplied log sampling policy. The browser SDK composes multiple {@link LogSampler}
 * values (logical AND via {@link createSdkLogSampler}) and enforces the result in
 * {@link import ('./logger-patch.js').patchLoggerEmit}. OpenTelemetry Logs has no standard
 * sampler in the export pipeline yet; this type anticipates that model.
 *
 * **When it runs:** at API `Logger.emit` time, on the {@link import ('@opentelemetry/api').LogRecord}
 * passed to `emit`. It does not gate `Logger.enabled()`.
 *
 * **Contract:** `shouldSample` receives the full log record. Implementations may ignore fields
 * today (e.g. session-wide on/off) but should accept `record` so per-event rules can be added later.
 * Return `true` to forward to the delegate `emit`, `false` to drop the record.
 *
 * **Loggers:** only instances returned from `logs.getLogger()` after `startBrowserSdk` applies
 * `patchLoggerEmit` are wrapped. Loggers cached before startup are not filtered.
 */
export type LogSampler = {
    shouldSample: (record: import("@opentelemetry/api").LogRecord) => boolean;
};
