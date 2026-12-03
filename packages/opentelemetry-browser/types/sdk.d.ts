/**
 * @param {BrowserSdkConfiguration} [cfg]
 * @returns {BrowserSdk}
 */
export function startBrowserSdk(cfg?: BrowserSdkConfiguration): BrowserSdk;
/**
 * @param {BrowserSdkConfiguration} cfg
 * @param {StartBrowserSdkDeps} [deps]
 * @returns {BrowserSdk}
 */
export function startBrowserSdkWithDeps(cfg?: BrowserSdkConfiguration, deps?: StartBrowserSdkDeps): BrowserSdk;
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
    logLevel?: "warn" | "error" | "none" | "info" | "debug" | "verbose" | "all" | undefined;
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
    session?: import("./session/config.js").SessionConfig | undefined;
    pageRoute?: false | import("./page-route.js").PageRouteResolver | undefined;
    frustration?: boolean | import("./frustration/config.js").FrustrationConfig | undefined;
    ignoreFetchUrls?: (string | RegExp)[] | undefined;
    disableInstrumentations?: (keyof InstrumentationsConfigMap)[] | undefined;
    replay?: import("./replay/types.js").ReplayConfig | undefined;
};
export type BrowserSdkConfiguration = SdkConfig & EdotConfig;
export type StartBrowserSdkDeps = {
    /**
     * injected by the replay bundle; not public configuration
     */
    recorderFactory?: ((recordOptions: object) => import("./replay/capture.js").ReplayRecorder) | undefined;
};
export type BrowserSdk = {
    shutdown: () => Promise<void>;
    getSession: import("./session.js").SessionApi["getSession"];
    observe: import("./session.js").SessionApi["observe"];
    endSession: import("./session.js").SessionApi["endSession"];
    addAction: import("./action.js").ActionApi["addAction"];
    /**
     * Sets the
     * low-cardinality route of the current page (e.g. `/product/{id}`), added as
     * `url.template` to spans and log records. The route applies until the page
     * path changes, so call it after your router updates the URL. Passing
     * `undefined` falls back to the `pageRoute` configuration.
     */
    setPageRoute: (route: string | undefined) => void;
};
export type DefaultConfigProps = "logLevel" | "serviceName" | "resourceAttributes" | "exportConfig";
