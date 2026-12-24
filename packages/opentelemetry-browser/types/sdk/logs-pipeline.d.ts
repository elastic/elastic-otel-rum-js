/**
 * @param {Object} options
 * @param {import('./feature.js').FeatureLogRecordProcessor[]} options.logProcessors
 * @param {string} options.logsUrl
 * @param {Record<string, string> | undefined} options.exportHeaders
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor[]}
 */
export function buildLoggerProviderProcessors({ logProcessors, logsUrl, exportHeaders, }: {
    logProcessors: import("./feature.js").FeatureLogRecordProcessor[];
    logsUrl: string;
    exportHeaders: Record<string, string> | undefined;
}): import("@opentelemetry/sdk-logs").LogRecordProcessor[];
