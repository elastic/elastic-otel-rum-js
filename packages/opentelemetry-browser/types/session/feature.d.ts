/**
 * @returns {import('../sdk/feature.js').SdkFeature<SessionConfig | undefined, SessionApi>}
 */
export function createSessionFeature(): import("../sdk/feature.js").SdkFeature<SessionConfig | undefined, SessionApi>;
export type SessionConfig = import("./config.js").SessionConfig;
export type SessionApi = import("./api.js").SessionApi;
