/**
 * Infers a route from the URL by replacing ID-like path segments (numbers,
 * UUIDs, hashes and ULIDs) with `{id}`. The query string is dropped. The
 * route of hash-based routers (`#/cart/123`) is kept. Returns `undefined`
 * for strings that are not valid URLs.
 * @example inferPageRoute(new URL('https://shop.test/product/123?ref=ad')) // '/product/{id}'
 * @param {URL | string} url
 * @returns {string | undefined}
 */
export function inferPageRoute(url: URL | string): string | undefined;
/**
 * Keeps the route of the current page. A route set with `setRoute` applies
 * until the page path changes, after that the resolver is used.
 */
export class PageRouteManager {
    /** @param {PageRouteManagerOptions} [opts] */
    constructor(opts?: PageRouteManagerOptions);
    _getHref: () => string | undefined;
    /** @type {PageRouteResolver | undefined} */
    _resolver: PageRouteResolver | undefined;
    /** @type {{pageKey: string | undefined, route: string} | undefined} */
    _override: {
        pageKey: string | undefined;
        route: string;
    } | undefined;
    /** @type {{href: string, route: string | undefined} | undefined} */
    _resolved: {
        href: string;
        route: string | undefined;
    } | undefined;
    /** @type {{href: string, pageKey: string | undefined} | undefined} */
    _lastPage: {
        href: string;
        pageKey: string | undefined;
    } | undefined;
    /** @param {PageRouteResolver | undefined} resolver */
    setResolver(resolver: PageRouteResolver | undefined): void;
    /**
     * Sets the route of the current page. Passing `undefined` falls back to
     * the resolver.
     * @param {string | undefined} route
     */
    setRoute(route: string | undefined): void;
    /** @returns {string | undefined} */
    getRoute(): string | undefined;
    /**
     * The page is identified by its path and hash route, so query changes and
     * in-page anchors keep the route set by the application.
     * @param {string | undefined} href
     * @returns {string | undefined}
     */
    _getPageKey(href: string | undefined): string | undefined;
}
export type PageRouteResolver = import("./config.js").PageRouteResolver;
export type PageRouteManagerOptions = {
    /**
     * returns the current page URL
     */
    getHref?: (() => string | undefined) | undefined;
};
