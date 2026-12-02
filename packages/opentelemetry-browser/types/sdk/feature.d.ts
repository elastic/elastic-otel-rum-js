export type Sampler = import("@opentelemetry/sdk-trace").Sampler;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type LogSampler = import("../sdk/sampler.js").LogSampler;
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type SdkComponents = {
    traces?: {
        processors?: import("@opentelemetry/sdk-trace").SpanProcessor[] | undefined;
        sampler?: import("@opentelemetry/sdk-trace").Sampler | undefined;
    } | undefined;
    logs?: {
        processors?: import("@opentelemetry/sdk-logs").LogRecordProcessor[] | undefined;
        sampler?: import("../sdk/sampler.js").LogSampler | undefined;
    } | undefined;
};
/**
 * Pluggable browser SDK feature (session, future metrics, etc.).
 */
export type SdkFeature<ConfigType, ApiType> = {
    api: ApiType;
    start: (config: ConfigType) => SdkComponents;
    shutdown: () => void;
};
