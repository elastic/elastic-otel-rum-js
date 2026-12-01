export type Sampler = import("@opentelemetry/sdk-trace").Sampler;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
/**
 * Pluggable browser SDK feature (session, future metrics, etc.).
 */
export type SdkFeature<ConfigType, ApiType> = {
    api: ApiType;
    start: (config: ConfigType) => {
        traces?: {
            processors?: SpanProcessor[];
            sampler?: Sampler;
        };
        logs?: {
            processors?: LogRecordProcessor[];
        };
    };
    shutdown: () => void;
};
