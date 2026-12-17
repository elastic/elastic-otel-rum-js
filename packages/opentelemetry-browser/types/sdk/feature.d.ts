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
 * Feature-private hooks for wiring between features (not part of the public SDK).
 */
export type SdkFeatureInternals = Record<string, unknown>;
/**
 * SDK config slice plus optional extra keys before normalization.
 */
export type FeatureConfigRecord<Config extends object> = Config & Record<string, unknown>;
export type BrowserSdkConfiguration = import("../sdk.js").BrowserSdkConfiguration;
export type BrowserSdkConfigRecord = FeatureConfigRecord<BrowserSdkConfiguration>;
/**
 * Feature factory: normalizes its slice of SDK config, then builds a runtime feature.
 */
export type SdkFeatureModule<
    ApiType extends FeatureApi = FeatureApi,
    SdkConfig extends object = BrowserSdkConfiguration,
> = {
    normalizeConfig: (record: FeatureConfigRecord<SdkConfig>) => FeatureConfigRecord<SdkConfig>;
    create: (config: FeatureConfigRecord<SdkConfig>) => SdkFeature<ApiType>;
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
    internals?: SdkFeatureInternals | undefined;
    /**
     * runs feature lifecycle after components are registered in the SDK
     */
    start: (deps: SdkFeatureStartDeps) => void;
    shutdown: () => void | Promise<void>;
};