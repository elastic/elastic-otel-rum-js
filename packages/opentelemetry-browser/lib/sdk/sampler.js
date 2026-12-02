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
