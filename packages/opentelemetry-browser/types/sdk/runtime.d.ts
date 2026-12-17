import type { SdkBus } from "./bus.js";
export type SdkFeatureRuntime = {
    bus: SdkBus;
};
export function createSdkFeatureRuntime(): SdkFeatureRuntime;