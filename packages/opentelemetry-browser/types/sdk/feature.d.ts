export type Sampler = import("@opentelemetry/sdk-trace").Sampler;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type FeatureSpanProcessor = SpanProcessor & {
    name: string;
};
export type LogSampler = import("./sampler.js").LogSampler;
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type FeatureLogRecordProcessor = LogRecordProcessor & {
    name: string;
};
export type SdkComponents = {
    traces?: {
        /**
         * enrichment in the trace SDK pipeline
         */
        processors?: FeatureSpanProcessor[] | undefined;
        sampler?: import("@opentelemetry/sdk-trace").Sampler | undefined;
    } | undefined;
    logs?: {
        /**
         * enrichment in the logs SDK pipeline
         */
        processors?: FeatureLogRecordProcessor[] | undefined;
        /**
         * drop/allow via patched `enabled` / `emit`; see {@link LogSampler}
         */
        sampler?: import("./sampler.js").LogSampler | undefined;
    } | undefined;
};
/**
 * Object whose values are all functions (a feature’s public SDK methods).
 */
export type FeatureApi = Record<string, (...args: any[]) => any>;
/**
 * Dependencies passed when the browser SDK starts a feature (after logs/traces SDKs).
 */
export type SdkFeatureStartDeps = {
    /**
     * EDOT logs provider after {@link import ('./logger-patch.js').patchLoggerEmit}
     */
    loggerProvider: import("@opentelemetry/api").LoggerProvider;
};
/**
 * SDK config slice plus optional extra keys before normalization.
 */
export type FeatureConfigRecord<Config extends object> = Config & Record<string, unknown>;
export type BrowserSdkConfiguration = import("./sdk-factory.js").BrowserSdkConfiguration;
/**
 * Full SDK configuration plus optional extra keys before normalization.
 */
export type BrowserSdkConfigRecord = FeatureConfigRecord<BrowserSdkConfiguration>;
export type SdkFeatureRuntime = import("./runtime.js").SdkFeatureRuntime;
/**
 * Feature factory: normalizes its slice of SDK config, then builds a runtime feature.
 */
export type SdkFeatureModule<ApiType extends FeatureApi = FeatureApi, SdkConfig extends object = import("./sdk-factory.js").BrowserSdkConfiguration> = {
    normalizeConfig?: ((record: FeatureConfigRecord<SdkConfig>) => FeatureConfigRecord<SdkConfig>) | undefined;
    create: (config: FeatureConfigRecord<SdkConfig>, runtime: SdkFeatureRuntime) => SdkFeature<ApiType>;
};
/**
 * Pluggable browser SDK feature (session, future metrics, etc.).
 */
export type SdkFeature<ApiType extends FeatureApi> = {
    /**
     * stable feature identifier (e.g. `"session"`)
     */
    name: string;
    /**
     * public API to be exposed in the returned SDK
     */
    api: ApiType;
    /**
     * trace/log samplers and processors wired into the SDK
     */
    components: SdkComponents;
    /**
     * runs feature lifecycle after components are registered in the SDK
     */
    start: (deps: SdkFeatureStartDeps) => void;
    shutdown: () => void | Promise<void>;
};
