/** @type {PageRouteApi} */
export const NOOP_PAGE_ROUTE_API: PageRouteApi;
export type PageRouteManager = import("./manager.js").PageRouteManager;
export type PageRouteApi = {
    setPageRoute: (route: string | undefined) => void;
};
/** @typedef {import('./manager.js').PageRouteManager} PageRouteManager */
/**
 * @typedef {Object} PageRouteApi
 * @property {(route: string | undefined) => void} setPageRoute
 */
/**
 * @param {() => PageRouteManager | undefined} resolveManager
 * @returns {PageRouteApi}
 */
export function createPageRouteApi(resolveManager: () => PageRouteManager | undefined): PageRouteApi;
