/**
 * @param {BrowserSdkConfiguration} cfg
 * @param {{ recorderFactory?: import('./replay/capture.js').ReplayRecorderFactory }} [deps]
 * @returns {BrowserSdk}
 * @private
 */
export function startBrowserSdkWithDeps(cfg?: BrowserSdkConfiguration, deps?: {
    recorderFactory?: import("./replay/capture.js").ReplayRecorderFactory;
}): BrowserSdk;
export type BrowserSdkConfiguration = import("./browser-sdk-configuration.js").BrowserSdkConfiguration;
export type BrowserSdk = import("./browser-sdk-configuration.js").BrowserSdk;
export type InstrumentationsConfigMap = import("./browser-sdk-configuration.js").InstrumentationsConfigMap;
export type DefaultConfigProps = "logLevel" | "serviceName" | "resourceAttributes" | "exportConfig";
