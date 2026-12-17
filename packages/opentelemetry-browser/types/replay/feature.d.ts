import type { FeatureApi, BrowserSdkConfigRecord, SdkFeature, SdkFeatureModule } from "../sdk/feature.js";
export type ReplayFeatureWiring = {
    resolveSessionManager: () => import("../session/manager.js").SessionManager | undefined;
};
export const replayFeature: SdkFeatureModule<FeatureApi> & {
    create: (config: BrowserSdkConfigRecord, wiring: ReplayFeatureWiring) => SdkFeature<FeatureApi>;
};