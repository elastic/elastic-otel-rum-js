/**
 * @param {Object} options
 * @param {import('./feature.js').FeatureLogRecordProcessor[]} options.logProcessors
 * @param {string} options.logsUrl
 * @param {Record<string, string> | undefined} options.exportHeaders
 * @param {boolean} options.includeReplayRoute
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor[]}
 */
export function buildLoggerProviderProcessors({ logProcessors, logsUrl, exportHeaders, includeReplayRoute, }: {
    logProcessors: import("./feature.js").FeatureLogRecordProcessor[];
    logsUrl: string;
    exportHeaders: Record<string, string> | undefined;
    includeReplayRoute: boolean;
}): import("@opentelemetry/sdk-logs").LogRecordProcessor[];
