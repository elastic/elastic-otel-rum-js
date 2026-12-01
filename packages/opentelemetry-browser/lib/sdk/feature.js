/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('@opentelemetry/sdk-trace').Sampler} Sampler */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */

/**
 * Pluggable browser SDK feature (session, future metrics, etc.).
 * @template ConfigType
 * @template ApiType
 * @typedef {Object} SdkFeature
 * @property {ApiType} api
 * @property {(config: ConfigType) => {traces?: { processors?: SpanProcessor[], sampler?: Sampler }, logs?: {processors?: LogRecordProcessor[]}}} start
 * @property {() => void} shutdown
 */

export {};
