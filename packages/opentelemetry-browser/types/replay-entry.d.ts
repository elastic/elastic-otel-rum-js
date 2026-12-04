/** @typedef {import('./browser-sdk-configuration.js').BrowserSdkConfiguration} BrowserSdkConfiguration */
/** @typedef {import('./browser-sdk-configuration.js').BrowserSdk} BrowserSdk */
/**
 * @param {BrowserSdkConfiguration} [cfg]
 * @returns {BrowserSdk}
 */
export function startBrowserSdk(cfg?: BrowserSdkConfiguration): BrowserSdk;
export type BrowserSdkConfiguration = import("./browser-sdk-configuration.js").BrowserSdkConfiguration;
export type BrowserSdk = import("./browser-sdk-configuration.js").BrowserSdk;
