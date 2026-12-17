export type { SessionConfig } from "./config.js";
export { NOOP_SESSION_API } from "./feature.js";
import type { SessionApi } from "./api.js";
import type { BrowserSdkConfigRecord, SdkFeature, SdkFeatureModule } from "../sdk/feature.js";
import type { SdkFeatureRuntime } from "../sdk/runtime.js";
export const sessionFeature: SdkFeatureModule<SessionApi> & {
    create: (config: BrowserSdkConfigRecord, runtime: SdkFeatureRuntime) => SdkFeature<SessionApi>;
};