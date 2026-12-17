/**
 * @typedef {Object} ReplayFeatureDeps
 * @property {ReplayRecorderFactory} [recorderFactory]
 */
/**
 * @typedef {Object} ReplayFeatureWiring
 * @property {() => SessionManager | undefined} resolveSessionManager
 */
/**
 * NOTE: deps and wiring shouldn't go away. The plan would be:
 * - the feature will have the rr-web dependency
 * - sdk start function will be a composition of features
 *  ```
 *  const startBrowserSdk = composeFeatures(session, action, replay, ...);
 *  ```
 * - replay will depend on sessions being sampled so `session:start` and
 *   `session:end` will signal wen to start and stop recording.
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
