/**
 * @returns {import('../sdk/feature.js').SdkFeature<UserApi>}
 */
export function createUserIdentityFeature(): import("../sdk/feature.js").SdkFeature<UserApi>;
export { NOOP_USER_API };
export type UserApi = import("./api.js").UserApi;
export type SdkComponents = import("../sdk/feature.js").SdkComponents;
import { NOOP_USER_API } from './api.js';
