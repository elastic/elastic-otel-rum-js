/** @typedef {import('./bus.js').SdkBus} SdkBus */
/**
 * Shared wiring between SDK features (internal only).
 * @typedef {Object} SdkFeatureRuntime
 * @property {SdkBus} bus
 */
/**
 * @returns {SdkFeatureRuntime}
 */
export function createSdkFeatureRuntime(): SdkFeatureRuntime;
export type SdkBus = import("./bus.js").SdkBus;
/**
 * Shared wiring between SDK features (internal only).
 */
export type SdkFeatureRuntime = {
    bus: SdkBus;
};
