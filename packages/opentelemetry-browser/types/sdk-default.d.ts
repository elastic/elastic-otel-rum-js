/**
 * Default GA feature set (no dimensions, frustration, or replay).
 * @type {(cfg?: import('./sdk/sdk-factory.js').BrowserSdkConfiguration) => import('./sdk/sdk-factory.js').BrowserSdk}
 */
export const startBrowserSdk: (cfg?: import("./sdk/sdk-factory.js").BrowserSdkConfiguration) => import("./sdk/sdk-factory.js").BrowserSdk;
