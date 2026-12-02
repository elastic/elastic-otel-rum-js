/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Values form upstream
 */
const NOT_RECORD = 0;
const RECORD_AND_SAMPLED = 2;

/**
 * Returns a Sampler that checks all samplers in the array. It works like a logical
 * AND operation being record_and_sampled decision `true` and not record `false`
 * @param {import('@opentelemetry/sdk-trace').Sampler[]} samplers
 * @returns {import('@opentelemetry/sdk-trace').Sampler}
 */
export function createSdkTraceSampler(samplers) {
    return {
        shouldSample(context, traceId, spanName, spanKind, attributes, links) {
            for (const s of samplers) {
                const result = s.shouldSample(
                    context,
                    traceId,
                    spanName,
                    spanKind,
                    attributes,
                    links
                );
                if (result.decision === NOT_RECORD) {
                    return {decision: NOT_RECORD};
                }
            }
            return {decision: RECORD_AND_SAMPLED};
        },
    };
}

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
export function createSdkLogSampler(samplers) {
    return {
        shouldSample(record) {
            for (const s of samplers) {
                const result = s.shouldSample(record);
                if (result === false) {
                    return false;
                }
            }
            return true;
        },
    };
}
