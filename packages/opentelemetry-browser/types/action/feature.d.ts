export { NOOP_ACTION_API } from "./feature.js";
import type { ActionApi } from "./api.js";
import type { SdkFeatureModule } from "../sdk/feature.js";
export const actionFeature: SdkFeatureModule<ActionApi>;