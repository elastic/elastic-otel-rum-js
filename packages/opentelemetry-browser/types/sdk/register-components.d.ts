/** @typedef {import('./feature.js').SdkComponents} SdkComponents */
/**
 * @typedef {Object} SdkComponentRegistries
 * @property {import('@opentelemetry/sdk-trace').Sampler[]} traceSamplers
 * @property {import('@opentelemetry/sdk-trace').SpanProcessor[]} spanProcessors
 * @property {import('./sampler.js').LogSampler[]} logSamplers
 * @property {import('@opentelemetry/sdk-logs').LogRecordProcessor[]} logProcessors
 */
/**
 * Registers trace and log components returned by a feature `start()` call.
 * @param {SdkComponents} components
 * @param {SdkComponentRegistries} registries
 */
export function registerSdkComponents(components: SdkComponents, registries: SdkComponentRegistries): void;
export type SdkComponents = import("./feature.js").SdkComponents;
export type SdkComponentRegistries = {
    traceSamplers: import("@opentelemetry/sdk-trace").Sampler[];
    spanProcessors: import("@opentelemetry/sdk-trace").SpanProcessor[];
    logSamplers: import("./sampler.js").LogSampler[];
    logProcessors: import("@opentelemetry/sdk-logs").LogRecordProcessor[];
};
