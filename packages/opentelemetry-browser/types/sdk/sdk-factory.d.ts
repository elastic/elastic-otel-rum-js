/**
 * @param {readonly SdkFeatureModule[]} featureModules
 * @returns {(cfg?: BrowserSdkConfiguration) => BrowserSdk}
 */
export function createBrowserSdk(featureModules: readonly SdkFeatureModule[]): (cfg?: BrowserSdkConfiguration) => BrowserSdk;
export type SdkFeatureModule = import("./feature.js").SdkFeatureModule;
export type BrowserSdkConfiguration = import("../sdk.js").BrowserSdkConfiguration;
export type BrowserSdk = import("../sdk.js").BrowserSdk;