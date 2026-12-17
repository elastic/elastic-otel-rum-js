export type { SessionConfig } from "./config.js";
export { NOOP_SESSION_API } from "./feature.js";
import type { SessionApi } from "./api.js";
import type { SdkFeatureModule } from "../sdk/feature.js";
export const sessionFeature: SdkFeatureModule<SessionApi>;