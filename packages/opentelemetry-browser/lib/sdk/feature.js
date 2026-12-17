/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('@opentelemetry/sdk-trace').Sampler} Sampler */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {SpanProcessor & {name: string}} FeatureSpanProcessor */
/** @typedef {import('./sampler.js').LogSampler} LogSampler */
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/** @typedef {LogRecordProcessor & {name: string}} FeatureLogRecordProcessor */
/**
 * @typedef {Object} SdkComponents
 * @property {Object} [traces]
 * @property {FeatureSpanProcessor[]} [traces.processors] enrichment in the trace SDK pipeline
 * @property {Sampler} [traces.sampler]
 * @property {Object} [logs]
 * @property {FeatureLogRecordProcessor[]} [logs.processors] enrichment in the logs SDK pipeline
 * @property {LogSampler} [logs.sampler] drop/allow via patched `enabled` / `emit`; see {@link LogSampler}
 */

/**
 * Object whose values are all functions (a feature’s public SDK methods).
 * @typedef {Record<string, function(...any): any>} FeatureApi
 */

/**
 * Dependencies passed when the browser SDK starts a feature (after logs/traces SDKs).
 * @typedef {Object} SdkFeatureStartDeps
 * @property {import('@opentelemetry/api').LoggerProvider} loggerProvider
 * EDOT logs provider after {@link import('./logger-patch.js').patchLoggerEmit}
 */

/**
 * @typedef {Record<string, unknown>} SdkFeatureInternals
 * Feature-private hooks for wiring between features (not part of the public SDK).
 * @internal
 */

/**
 * SDK config slice plus optional extra keys before normalization.
 * @template {object} Config
 * @typedef {Config & Record<string, unknown>} FeatureConfigRecord
 */

/**
 * @typedef {import('../sdk.js').BrowserSdkConfiguration} BrowserSdkConfiguration
 */

/**
 * Full SDK configuration plus optional extra keys before normalization.
 * @typedef {FeatureConfigRecord<BrowserSdkConfiguration>} BrowserSdkConfigRecord
 */

/**
 * Feature factory: normalizes its slice of SDK config, then builds a runtime feature.
 * @template {FeatureApi} [ApiType=FeatureApi]
 * @template {object} [SdkConfig=BrowserSdkConfiguration] full SDK configuration object
 * @typedef {Object} SdkFeatureModule
 * @property {(record: FeatureConfigRecord<SdkConfig>) => FeatureConfigRecord<SdkConfig>} normalizeConfig
 * @property {(config: FeatureConfigRecord<SdkConfig>) => SdkFeature<ApiType>} create
 */

/**
 * Pluggable browser SDK feature (session, future metrics, etc.).
 * @template {FeatureApi} ApiType
 * @typedef {Object} SdkFeature
 * @property {string} name stable feature identifier (e.g. `"session"`)
 * @property {ApiType} api public API to be exposed in the returned SDK
 * @property {SdkComponents} components trace/log samplers and processors wired into the SDK
 * @property {SdkFeatureInternals} [internals]
 * @property {(deps: SdkFeatureStartDeps) => void} start
 * runs feature lifecycle after components are registered in the SDK
 * @property {() => void | Promise<void>} shutdown
 */

export {};
