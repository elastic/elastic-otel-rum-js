export { NOOP_USER_API } from "./feature.js";
import type { UserApi } from "./api.js";
import type { SdkFeatureModule } from "../sdk/feature.js";
export const userIdentityFeature: SdkFeatureModule<UserApi>;