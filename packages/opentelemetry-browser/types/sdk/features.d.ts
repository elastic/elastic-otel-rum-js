/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */
/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => void} shutdown
 */
/**
 * @param {import('../sdk.js').BrowserSdkConfiguration} config
 * @param {{ sessionManager?: import('../session/manager.js').SessionManager }} [runtime]
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config: import("../sdk.js").BrowserSdkConfiguration, runtime?: {
    sessionManager?: import("../session/manager.js").SessionManager;
}): SdkFeatureBundle;
export type AnySdkFeature = import("./feature.js").SdkFeature<import("./feature.js").FeatureApi>;
export type SdkFeatureBundle = {
    /**
     * registered features, in startup order
     */
    features: readonly AnySdkFeature[];
    shutdown: () => void;
};
