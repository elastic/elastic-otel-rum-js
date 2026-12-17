export type { PageRouteConfig } from "./config.js";
export { NOOP_PAGE_ROUTE_API } from "./feature.js";
import type { PageRouteApi } from "./api.js";
import type { SdkFeatureModule } from "../sdk/feature.js";
export const pageRouteFeature: SdkFeatureModule<PageRouteApi>;