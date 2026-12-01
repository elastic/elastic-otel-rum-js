/** @typedef {import('./sdk.js').BrowserSdkConfiguration} BrowserSdkConfiguration */
/** @typedef {import('./sdk.js').BrowserSdk} BrowserSdk */
/** @typedef {import('./sdk.js').StartBrowserSdkDeps} StartBrowserSdkDeps */
/**
 * @param {BrowserSdkConfiguration} cfg
 * @param {StartBrowserSdkDeps} [deps]
 * @returns {BrowserSdk}
 */
export function startBrowserSdk(cfg?: BrowserSdkConfiguration, deps?: StartBrowserSdkDeps): BrowserSdk;
export type BrowserSdkConfiguration = import("./sdk.js").BrowserSdkConfiguration;
export type BrowserSdk = import("./sdk.js").BrowserSdk;
export type StartBrowserSdkDeps = import("./sdk.js").StartBrowserSdkDeps;
