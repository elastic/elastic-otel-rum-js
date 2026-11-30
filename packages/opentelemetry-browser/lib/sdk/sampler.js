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
 * Returrns a Sampler that checks all samplers in the array. It wors like a logical
 * AND operation being record_adn_sampled decision `true` and not record `false`
 * @param {import('@opentelemetry/sdk-trace').Sampler[]} samplers
 * @returns {import('@opentelemetry/sdk-trace').Sampler}
 */
export function createSdkSampler(samplers) {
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
