/**
 * @param {SessionConfig | undefined} config
 * @param {{ sessionManager?: SessionManager }} [runtime]
 * @returns {import('../sdk/feature.js').SdkFeature<SessionApi>}
 */
export function createSessionFeature(config: SessionConfig | undefined, runtime?: {
    sessionManager?: SessionManager;
}): import("../sdk/feature.js").SdkFeature<SessionApi>;
export { NOOP_SESSION_API };
export type SessionConfig = import("./config.js").SessionConfig;
export type SessionApi = import("./api.js").SessionApi;
export type SdkComponents = import("../sdk/feature.js").SdkComponents;
import { SessionManager } from './manager.js';
import { NOOP_SESSION_API } from './api.js';
