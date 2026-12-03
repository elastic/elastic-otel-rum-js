/** @typedef {import('./feature.js').SdkFeature<any>} AnySdkFeature */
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
export type AnySdkFeature = import("./feature.js").SdkFeature<any>;
export type SdkFeatureBundle = {
    /**
     * registered features, in startup order
     */
    features: readonly AnySdkFeature[];
    shutdown: () => void;
};
