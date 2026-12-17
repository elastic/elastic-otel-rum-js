/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */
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
     * separate OTLP logs route for replay
     */
    replayLogsPipelineEnabled: boolean;
    /**
     * stops features in reverse order; may return pending promises
     */
    shutdown: () => Promise<void>[];
};