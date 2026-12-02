/** @typedef {import('./feature.js').SdkFeature<any, any>} AnySdkFeature */
/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => void} shutdown
 */
/**
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(): SdkFeatureBundle;
export type AnySdkFeature = import("./feature.js").SdkFeature<any, any>;
export type SdkFeatureBundle = {
    /**
     * registered features, in startup order
     */
    features: readonly AnySdkFeature[];
    shutdown: () => void;
};
