import type { FeatureApi, BrowserSdkConfigRecord, SdkFeature, SdkFeatureModule } from "../sdk/feature.js";
import type { SdkFeatureRuntime } from "../sdk/runtime.js";
export const replayFeature: SdkFeatureModule<FeatureApi> & {
    create: (config: BrowserSdkConfigRecord, runtime: SdkFeatureRuntime) => SdkFeature<FeatureApi>;
};