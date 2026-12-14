/**
 * Returns the low-cardinality route of the page at the given URL (e.g.
 * `/product/{id}`), or `undefined` to omit it. `inferPageRoute` is passed so
 * resolvers can fall back to it for the URLs they don't handle.
 * @typedef {(url: URL, inferPageRoute: (url: URL | string) => string | undefined) => string | undefined} PageRouteResolver
 */
/**
 * @typedef {Object} PageRouteConfig
 * @property {PageRouteResolver | false} [resolver] defaults to `inferPageRoute`; `false` to only use routes from `setPageRoute`
 */
/**
 * @param {unknown} config
 * @returns {PageRouteConfig}
 */
export function normalizePageRouteConfig(config: unknown): PageRouteConfig;
/**
 * Routes are inferred from URLs unless the configuration provides a resolver
 * or turns them off with `false`. Invalid values fall back to the default.
 * @param {PageRouteConfig | undefined} config
 * @returns {PageRouteResolver | undefined}
 */
export function resolvePageRouteResolver(config: PageRouteConfig | undefined): PageRouteResolver | undefined;
/**
 * Returns the low-cardinality route of the page at the given URL (e.g.
 * `/product/{id}`), or `undefined` to omit it. `inferPageRoute` is passed so
 * resolvers can fall back to it for the URLs they don't handle.
 */
export type PageRouteResolver = (url: URL, inferPageRoute: (url: URL | string) => string | undefined) => string | undefined;
export type PageRouteConfig = {
    /**
     * defaults to `inferPageRoute`; `false` to only use routes from `setPageRoute`
     */
    resolver?: false | PageRouteResolver | undefined;
};
