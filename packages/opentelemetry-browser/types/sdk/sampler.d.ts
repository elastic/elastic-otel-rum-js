/**
 * Returrns a Sampler that checks all samplers in the array. It wors like a logical
 * AND operation being record_adn_sampled decision `true` and not record `false`
 * @param {import('@opentelemetry/sdk-trace').Sampler[]} samplers
 * @returns {import('@opentelemetry/sdk-trace').Sampler}
 */
export function createSdkSampler(samplers: import("@opentelemetry/sdk-trace").Sampler[]): import("@opentelemetry/sdk-trace").Sampler;
