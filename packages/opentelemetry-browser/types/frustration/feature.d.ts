/**
 * @param {boolean | FrustrationConfig | undefined} config
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
export function createFrustrationFeature(config: boolean | FrustrationConfig | undefined): import("../sdk/feature.js").SdkFeature<FeatureApi>;
export type FrustrationConfig = import("./config.js").FrustrationConfig;
export type FeatureApi = import("../sdk/feature.js").FeatureApi;
