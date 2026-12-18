/**
 * @param {BrowserSdkConfiguration} config
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config: BrowserSdkConfiguration): SdkFeatureBundle;
/**
 * @param {BrowserSdkConfiguration} config
 * @param {readonly import("./feature.js").SdkFeatureModule[]} featureModules
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatureBundle(config: BrowserSdkConfiguration, featureModules: readonly import("./feature.js").SdkFeatureModule[]): SdkFeatureBundle;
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
export const defaultSdkFeatureModules: readonly import("./feature.js").SdkFeatureModule[];
