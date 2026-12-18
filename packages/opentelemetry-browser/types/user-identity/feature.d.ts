export { NOOP_USER_API };
/** @type {import('../sdk/feature.js').SdkFeatureModule<UserApi>} */
export const userIdentityFeature: import("../sdk/feature.js").SdkFeatureModule<UserApi>;
export type UserIdentityFeatureConfig = Record<string, never>;
export type UserApi = import("./api.js").UserApi;
export type SdkComponents = import("../sdk/feature.js").SdkComponents;
import { NOOP_USER_API } from './api.js';
