export { NOOP_SESSION_API };
/** @type {import('../sdk/feature.js').SdkFeatureModule<SessionApi>} */
export const sessionFeature: import("../sdk/feature.js").SdkFeatureModule<SessionApi>;
export type SessionConfig = import("./config.js").SessionConfig;
export type SessionApi = import("./api.js").SessionApi;
export type SdkComponents = import("../sdk/feature.js").SdkComponents;
export type SdkFeatureRuntime = import("../sdk/runtime.js").SdkFeatureRuntime;
import { NOOP_SESSION_API } from './api.js';
