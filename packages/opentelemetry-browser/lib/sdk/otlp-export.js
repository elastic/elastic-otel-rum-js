/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {OTLPLogExporter} from '@opentelemetry/exporter-logs-otlp-http';
import {OTLPTraceExporter} from '@opentelemetry/exporter-trace-otlp-http';
import {BatchLogRecordProcessor} from '@opentelemetry/sdk-logs';
import {BatchSpanProcessor} from '@opentelemetry/sdk-trace';

/**
 * OTLP batch export processor for logs. Used when `exportConfig` is omitted from
 * `startLogsSdk` so export is fully controlled by EDOT processor pipelines.
 *
 * @param {string} url logs OTLP endpoint
 * @param {Record<string, string> | undefined} headers
 * @param {import('@opentelemetry/sdk-logs').BatchLogRecordProcessorOptions} [batchProcessorConfig]
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor}
 */
export function createOtlpBatchLogRecordProcessor(
    url,
    headers,
    batchProcessorConfig
) {
    return new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({url, headers}),
        ...(batchProcessorConfig ?? {}),
    });
}

/**
 * @param {string} url traces OTLP endpoint
 * @param {Record<string, string> | undefined} headers
 * @param {import('@opentelemetry/sdk-trace').BatchSpanProcessorOptions} [batchProcessorConfig]
 * @returns {import('@opentelemetry/sdk-trace').SpanProcessor}
 */
export function createOtlpBatchSpanProcessor(
    url,
    headers,
    batchProcessorConfig
) {
    return new BatchSpanProcessor({
        exporter: new OTLPTraceExporter({url, headers}),
        ...(batchProcessorConfig ?? {}),
    });
}
