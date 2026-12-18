/**
 * @param {BrowserSdkConfiguration} config
 * @param {readonly SdkFeatureModule[]} featureModules
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatureBundle(config: BrowserSdkConfiguration, featureModules: readonly SdkFeatureModule[]): SdkFeatureBundle;
/**
 * @param {BrowserSdkConfiguration} config
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config: BrowserSdkConfiguration): SdkFeatureBundle;
/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */
/** @typedef {import('./feature.js').BrowserSdkConfigRecord} BrowserSdkConfigRecord */
/** @typedef {import('./feature.js').SdkFeatureModule} SdkFeatureModule */
/** @typedef {import('./feature.js').FeatureApi} FeatureApi */
/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => Promise<void>[]} shutdown stops features in reverse order; may return pending promises
 */
/** @typedef {import('./sdk-factory.js').BrowserSdkConfiguration} BrowserSdkConfiguration */
/** @type {readonly SdkFeatureModule[]} */
export const defaultSdkFeatureModules: readonly SdkFeatureModule[];
export type AnySdkFeature = import("./feature.js").SdkFeature<import("./feature.js").FeatureApi>;
export type BrowserSdkConfigRecord = import("./feature.js").BrowserSdkConfigRecord;
export type SdkFeatureModule = import("./feature.js").SdkFeatureModule;
export type FeatureApi = import("./feature.js").FeatureApi;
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
export type BrowserSdkConfiguration = import("./sdk-factory.js").BrowserSdkConfiguration;
