/**
 * @param {readonly SdkFeatureModule[]} featureModules
 * @returns {(cfg?: BrowserSdkConfiguration) => BrowserSdk}
 */
export function createBrowserSdk(featureModules: readonly SdkFeatureModule[]): (cfg?: BrowserSdkConfiguration) => BrowserSdk;
export type SdkFeatureModule = import("./feature.js").SdkFeatureModule;
export type SdkFeatureBundle = import("./features.js").SdkFeatureBundle;
export type InstrumentationsConfigMap = {
    "document-load": import("@opentelemetry/browser-instrumentation/experimental/document-load").DocumentLoadInstrumentationConfig;
    "long-animation-frame": import("@opentelemetry/browser-instrumentation/experimental/long-animation-frame").LongAnimationFrameInstrumentationConfig;
    "navigation": import("@opentelemetry/browser-instrumentation/experimental/navigation").NavigationInstrumentationConfig;
    "navigation-timing": import("@opentelemetry/browser-instrumentation/experimental/navigation-timing").NavigationTimingInstrumentationConfig;
    "resource-timing": import("@opentelemetry/browser-instrumentation/experimental/resource-timing").ResourceTimingInstrumentationConfig;
    "fetch": import("@opentelemetry/browser-instrumentation/experimental/fetch").FetchInstrumentationConfig;
    "user-action": import("@opentelemetry/browser-instrumentation/experimental/user-action").UserActionInstrumentationConfig;
    "xhr": import("@opentelemetry/browser-instrumentation/experimental/xhr").XhrInstrumentationConfig;
    "errors": import("@opentelemetry/browser-instrumentation/experimental/errors").ErrorsInstrumentationConfig;
    "web-vitals": import("@opentelemetry/browser-instrumentation/experimental/web-vitals").WebVitalsInstrumentationConfig;
};
/**
 * Configuration that is defined in upstream SDK
 */
export type SdkConfig = {
    disabled?: boolean | undefined;
    logLevel?: "warn" | "error" | "all" | "none" | "info" | "debug" | "verbose" | undefined;
    serviceName?: string | undefined;
    serviceVersion?: string | undefined;
    resourceAttributes?: import("@opentelemetry/api").Attributes | undefined;
    exportConfig?: {
        url?: string;
        tracesUrl?: string;
        logsUrl?: string;
        headers?: Record<string, string>;
    } | undefined;
};
/**
 * Configuration properties that are only in EDOT
 */
export type EdotConfig = {
    instrumentations?: Partial<InstrumentationsConfigMap> | undefined;
    session?: import("../session/config.js").SessionConfig | undefined;
    pageRoute?: import("../page-route/config.js").PageRouteConfig | undefined;
    frustration?: boolean | import("../frustration/config.js").FrustrationConfig | undefined;
    clickLabels?: import("../click-label/config.js").ClickLabelsMode | undefined;
    replay?: import("../replay/types.js").ReplayConfig | undefined;
    ignoreFetchUrls?: (string | RegExp)[] | undefined;
    disableInstrumentations?: (keyof InstrumentationsConfigMap)[] | undefined;
};
export type BrowserSdkConfiguration = SdkConfig & EdotConfig;
export type BrowserSdk = {
    shutdown: () => Promise<void>;
    getSession: import("../session/api.js").SessionApi["getSession"];
    observe: import("../session/api.js").SessionApi["observe"];
    endSession: import("../session/api.js").SessionApi["endSession"];
    setUser: import("../user-identity/api.js").UserApi["setUser"];
    clearUser: import("../user-identity/api.js").UserApi["clearUser"];
    setAttributes: import("../user-identity/api.js").UserApi["setAttributes"];
    clearAttributes: import("../user-identity/api.js").UserApi["clearAttributes"];
    setPageRoute: import("../page-route/api.js").PageRouteApi["setPageRoute"];
    addAction: import("../action/api.js").ActionApi["addAction"];
};
export type DefaultConfigProps = "logLevel" | "serviceName" | "resourceAttributes" | "exportConfig";
