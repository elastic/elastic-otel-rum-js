/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {isReplayLog} from '../replay/log-record.js';
import {
    createFilteredLogRecordProcessor,
    createSdkLogRecordProcessor,
} from './processors.js';
import {createOtlpBatchLogRecordProcessor} from './otlp-export.js';

/**
 * @param {Object} options
 * @param {import('./feature.js').FeatureLogRecordProcessor[]} options.logProcessors
 * @param {string} options.logsUrl
 * @param {Record<string, string> | undefined} options.exportHeaders
 * @param {boolean} options.includeReplayRoute
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor[]}
 */
export function buildLoggerProviderProcessors({
    logProcessors,
    logsUrl,
    exportHeaders,
    includeReplayRoute,
}) {
    const telemetryLogsPipeline = createSdkLogRecordProcessor([
        ...logProcessors,
        createOtlpBatchLogRecordProcessor(logsUrl, exportHeaders),
    ]);

    /** @type {import('@opentelemetry/sdk-logs').LogRecordProcessor[]} */
    const loggerProviderProcessors = [
        createFilteredLogRecordProcessor(
            (record) => !isReplayLog(record),
            telemetryLogsPipeline
        ),
    ];

    if (includeReplayRoute) {
        const sessionAttribsProcessor = logProcessors.find(
            (p) => p.name === 'SessionLogAttributesProcessor'
        );
        if (sessionAttribsProcessor) {
            const replayLogsPipeline = createSdkLogRecordProcessor([
                sessionAttribsProcessor,
                createOtlpBatchLogRecordProcessor(logsUrl, exportHeaders),
            ]);
            loggerProviderProcessors.push(
                createFilteredLogRecordProcessor(
                    isReplayLog,
                    replayLogsPipeline
                )
            );
        }
    }

    return loggerProviderProcessors;
}
