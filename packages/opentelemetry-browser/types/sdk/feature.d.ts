export type Sampler = import("@opentelemetry/sdk-trace").Sampler;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type LogSampler = import("./sampler.js").LogSampler;
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type SdkComponents = {
    traces?: {
        /**
         * enrichment in the trace SDK pipeline
         */
        processors?: import("@opentelemetry/sdk-trace").SpanProcessor[] | undefined;
        sampler?: import("@opentelemetry/sdk-trace").Sampler | undefined;
    } | undefined;
    logs?: {
        /**
         * enrichment in the logs SDK pipeline
         */
        processors?: import("@opentelemetry/sdk-logs").LogRecordProcessor[] | undefined;
        /**
         * drop/allow at API `emit`; see {@link LogSampler}
         */
        sampler?: import("./sampler.js").LogSampler | undefined;
    } | undefined;
};
/**
 * Pluggable browser SDK feature (session, future metrics, etc.).
 */
export type SdkFeature<ConfigType, ApiType> = {
    /**
     * stable feature identifier (e.g. `"sessions"`)
     */
    name: string;
    /**
     * public API to be exposed in the returned SDK
     */
    api: ApiType;
    start: (config: ConfigType) => SdkComponents;
    shutdown: () => void;
};
