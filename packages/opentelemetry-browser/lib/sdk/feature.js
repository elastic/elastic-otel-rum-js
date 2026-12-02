/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('@opentelemetry/sdk-trace').Sampler} Sampler */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {import('../sdk/sampler.js').LogSampler} LogSampler */
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/**
 * @typedef {Object} SdkComponents
 * @property {Object} [traces]
 * @property {SpanProcessor[]} [traces.processors]
 * @property {Sampler} [traces.sampler]
 * @property {Object} [logs]
 * @property {LogRecordProcessor[]} [logs.processors]
 * @property {LogSampler} [logs.sampler]
 */

/**
 * Pluggable browser SDK feature (session, future metrics, etc.).
 * @template ConfigType
 * @template ApiType
 * @typedef {Object} SdkFeature
 * @property {ApiType} api
 * @property {(config: ConfigType) => SdkComponents} start
 * @property {() => void} shutdown
 */

export {};
