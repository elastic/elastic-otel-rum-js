/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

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
export function registerSdkComponents(components, registries) {
    if (components.traces?.sampler) {
        registries.traceSamplers.push(components.traces.sampler);
    }
    if (components.traces?.processors) {
        registries.spanProcessors.push(...components.traces.processors);
    }
    if (components.logs?.processors) {
        registries.logProcessors.push(...components.logs.processors);
    }
    if (components.logs?.sampler) {
        registries.logSamplers.push(components.logs.sampler);
    }
}
