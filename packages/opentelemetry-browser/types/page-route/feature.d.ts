/**
 * @param {PageRouteConfig | undefined} config
 * @returns {import('../sdk/feature.js').SdkFeature<PageRouteApi>}
 */
export function createPageRouteFeature(config: PageRouteConfig | undefined): import("../sdk/feature.js").SdkFeature<PageRouteApi>;
export { NOOP_PAGE_ROUTE_API };
export type PageRouteConfig = import("./config.js").PageRouteConfig;
export type PageRouteApi = import("./api.js").PageRouteApi;
export type SdkComponents = import("../sdk/feature.js").SdkComponents;
import { NOOP_PAGE_ROUTE_API } from './api.js';
