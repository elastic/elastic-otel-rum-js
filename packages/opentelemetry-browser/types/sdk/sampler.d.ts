/**
 * Returns a Sampler that checks all samplers in the array. It works like a logical
 * AND on {@link NOT_RECORD}: any child that does not record drops the span. Among
 * accepting children, the strictest decision wins (`RECORD` over `RECORD_AND_SAMPLED`),
 * and `attributes` are shallow-merged.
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
 * **When it runs:** on patched API loggers, via `Logger.enabled` (including when `emit` calls
 * `this.enabled(record)` before delegating). `shouldSample` receives a {@link import('@opentelemetry/api').LogRecord}
 * or the subset passed to `enabled`.
 *
 * **Contract:** Implementations may ignore fields today (e.g. session-wide on/off) but should
 * accept `record` so per-event rules can be added later. Return `true` to allow the delegate,
 * `false` to treat the logger as disabled for that record.
 *
 * **Loggers:** only instances returned from EDOT’s `loggerProvider.getLogger()` after
 * `startBrowserSdk` applies `patchLoggerEmit` are wrapped. Loggers cached before startup are
 * not filtered. Features must not use the global `logs.getLogger()` API.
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
 * **When it runs:** on patched API loggers, via `Logger.enabled` (including when `emit` calls
 * `this.enabled(record)` before delegating). `shouldSample` receives a {@link import ('@opentelemetry/api').LogRecord}
 * or the subset passed to `enabled`.
 *
 * **Contract:** Implementations may ignore fields today (e.g. session-wide on/off) but should
 * accept `record` so per-event rules can be added later. Return `true` to allow the delegate,
 * `false` to treat the logger as disabled for that record.
 *
 * **Loggers:** only instances returned from EDOT’s `loggerProvider.getLogger()` after
 * `startBrowserSdk` applies `patchLoggerEmit` are wrapped. Loggers cached before startup are
 * not filtered. Features must not use the global `logs.getLogger()` API.
 */
export type LogSampler = {
    shouldSample: (record: import("@opentelemetry/api").LogRecord) => boolean;
};
