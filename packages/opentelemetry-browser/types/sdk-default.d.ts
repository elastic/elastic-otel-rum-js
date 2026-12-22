/**
 * The default SDK function includes all features but replay
 * TODO: fix types so replay configuration does not appear when consumers
 * import this function
 */
export const startBrowserSdk: (cfg?: BrowserSdkConfiguration) => BrowserSdk;
