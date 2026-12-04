/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./manager.js').PageRouteManager} PageRouteManager */

/**
 * @typedef {Object} PageRouteApi
 * @property {(route: string | undefined) => void} setPageRoute
 */

/**
 * @param {() => PageRouteManager | undefined} resolveManager
 * @returns {PageRouteApi}
 */
function createPageRouteApi(resolveManager) {
    return {
        /**
         * Sets the low-cardinality route of the current page (e.g.
         * `/product/{id}`), added as `url.template` to spans and log records.
         * The route applies until the page path changes. Passing `undefined`
         * falls back to `page-route.resolver`.
         * @param {string | undefined} route
         */
        setPageRoute(route) {
            resolveManager()?.setRoute(route);
        },
    };
}

/** @type {PageRouteApi} */
export const NOOP_PAGE_ROUTE_API = createPageRouteApi(() => undefined);

export {createPageRouteApi};
