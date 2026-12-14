/**
 * @returns {import('../sdk/feature.js').SdkFeature<ActionApi>}
 */
export function createActionFeature(): import("../sdk/feature.js").SdkFeature<ActionApi>;
export { NOOP_ACTION_API };
export type ActionApi = import("./api.js").ActionApi;
import { NOOP_ACTION_API } from './api.js';
