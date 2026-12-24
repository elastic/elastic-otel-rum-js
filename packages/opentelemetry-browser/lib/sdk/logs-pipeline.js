/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createSdkLogRecordProcessor} from './processors.js';
import {createOtlpBatchLogRecordProcessor} from './otlp-export.js';

/**
 * @param {Object} options
 * @param {import('./feature.js').FeatureLogRecordProcessor[]} options.logProcessors
 * @param {string} options.logsUrl
 * @param {Record<string, string> | undefined} options.exportHeaders
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor[]}
 */
export function buildLoggerProviderProcessors({
    logProcessors,
    logsUrl,
    exportHeaders,
}) {
    return [
        createSdkLogRecordProcessor([
            ...logProcessors,
            createOtlpBatchLogRecordProcessor(logsUrl, exportHeaders),
        ]),
    ];
}
