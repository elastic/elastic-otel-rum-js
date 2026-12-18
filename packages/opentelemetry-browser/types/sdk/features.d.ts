/**
 * @param {BrowserSdkConfiguration} config
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config: BrowserSdkConfiguration): SdkFeatureBundle;
export type AnySdkFeature = import("./feature.js").SdkFeature<import("./feature.js").FeatureApi>;
export type BrowserSdkConfigRecord = import("./feature.js").BrowserSdkConfigRecord;
export type SdkFeatureBundle = {
    /**
     * registered features, in startup order
     */
    features: readonly AnySdkFeature[];
    /**
     * stops features in reverse order; may return pending promises
     */
    shutdown: () => Promise<void>[];
};
export type BrowserSdkConfiguration = import("../sdk.js").BrowserSdkConfiguration;
