/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */
/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => void} shutdown
 */
/**
 * @param {import('../sdk.js').BrowserSdkConfiguration} config
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config: import("../sdk.js").BrowserSdkConfiguration): SdkFeatureBundle;
export type AnySdkFeature = import("./feature.js").SdkFeature<import("./feature.js").FeatureApi>;
export type SdkFeatureBundle = {
    /**
     * registered features, in startup order
     */
    features: readonly AnySdkFeature[];
    shutdown: () => void;
};
