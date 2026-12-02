/**
 * Returns a Sampler that checks all samplers in the array. It works like a logical
 * AND operation being record_and_sampled decision `true` and not record `false`
 * @param {import('@opentelemetry/sdk-trace').Sampler[]} samplers
 * @returns {import('@opentelemetry/sdk-trace').Sampler}
 */
export function createSdkTraceSampler(samplers: import("@opentelemetry/sdk-trace").Sampler[]): import("@opentelemetry/sdk-trace").Sampler;
/**
 * @typedef {Object} LogSampler
 * @property {(record: import('@opentelemetry/api').LogRecord) => boolean} shouldSample
 */
/**
 * Returns a Sampler that checks all samplers in the array. It works like a logical
 * AND operation for all inner samplers.
 *
 * NOTE: OTEL has no concept of sampling yet. Probably the approach would be to have a sampler
 * interface like traces. So we are anticipating it.
 * @param {LogSampler[]} samplers
 * @returns {LogSampler}
 */
export function createSdkLogSampler(samplers: LogSampler[]): LogSampler;
export type LogSampler = {
    shouldSample: (record: import("@opentelemetry/api").LogRecord) => boolean;
};
