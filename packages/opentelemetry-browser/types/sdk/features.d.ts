/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */
/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => Promise<void>[]} shutdown stops features in reverse order; may return pending promises
 */
/**
 * @param {import('../sdk.js').BrowserSdkConfiguration} config
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config: import("../sdk.js").BrowserSdkConfiguration): SdkFeatureBundle;
/**
 * @param {SdkFeatureBundle} bundle
 * @returns {boolean}
 */
export function isReplayLogsPipelineEnabled(bundle: SdkFeatureBundle): boolean;
export type AnySdkFeature = import("./feature.js").SdkFeature<import("./feature.js").FeatureApi>;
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