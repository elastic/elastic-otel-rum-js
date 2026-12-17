/**
 * @typedef {Object} ReplayFeatureDeps
 * @property {ReplayRecorderFactory} [recorderFactory]
 */
/**
 * @typedef {Object} ReplayFeatureWiring
 * @property {() => SessionManager | undefined} resolveSessionManager
 */
/**
 * @param {ReplayConfig | undefined} config
 * @param {ReplayFeatureDeps} deps
 * @param {ReplayFeatureWiring} wiring
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
export function createReplayFeature(config: ReplayConfig | undefined, deps: ReplayFeatureDeps, wiring: ReplayFeatureWiring): import("../sdk/feature.js").SdkFeature<FeatureApi>;
export type ReplayFeatureDeps = {
    recorderFactory?: import("./capture.js").ReplayRecorderFactory | undefined;
};
export type ReplayFeatureWiring = {
    resolveSessionManager: () => SessionManager | undefined;
};
export type FeatureApi = import("../sdk/feature.js").FeatureApi;
export type ReplayConfig = import("./types.js").ReplayConfig;
export type ReplayRecorderFactory = import("./capture.js").ReplayRecorderFactory;
export type SessionManager = import("../session/manager.js").SessionManager;
