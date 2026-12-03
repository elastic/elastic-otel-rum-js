/** @typedef {import('./sdk.js').BrowserSdkConfiguration} BrowserSdkConfiguration */
/** @typedef {import('./sdk.js').BrowserSdk} BrowserSdk */
/**
 * @param {BrowserSdkConfiguration} [cfg]
 * @returns {BrowserSdk}
 */
export function startBrowserSdk(cfg?: BrowserSdkConfiguration): BrowserSdk;
export type BrowserSdkConfiguration = import("./sdk.js").BrowserSdkConfiguration;
export type BrowserSdk = import("./sdk.js").BrowserSdk;
