/**
 * @param {SessionConfig | undefined} config
 * @returns {import('../sdk/feature.js').SdkFeature<SessionApi>}
 */
export function createSessionFeature(config: SessionConfig | undefined): import("../sdk/feature.js").SdkFeature<SessionApi>;
export type SessionConfig = import("./config.js").SessionConfig;
export type SessionApi = import("./api.js").SessionApi;
export type SdkComponents = import("../sdk/feature.js").SdkComponents;
