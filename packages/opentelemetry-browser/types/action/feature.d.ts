export { NOOP_ACTION_API };
/** @type {import('../sdk/feature.js').SdkFeatureModule<ActionApi>} */
export const actionFeature: import("../sdk/feature.js").SdkFeatureModule<ActionApi>;
export type ActionFeatureConfig = Record<string, never>;
export type ActionApi = import("./api.js").ActionApi;
import { NOOP_ACTION_API } from './api.js';
