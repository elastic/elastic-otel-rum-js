/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

import {inferPageRoute} from './manager.js';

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
export function normalizePageRouteConfig(config) {
    if (config === undefined || config === null) {
        return {};
    }
    if (typeof config !== 'object' || Array.isArray(config)) {
        diag.warn('Invalid "pageRoute" configuration. Using the defaults.');
        return {};
    }
    return config;
}

/**
 * Routes are inferred from URLs unless the configuration provides a resolver
 * or turns them off with `false`. Invalid values fall back to the default.
 * @param {PageRouteConfig | undefined} config
 * @returns {PageRouteResolver | undefined}
 */
export function resolvePageRouteResolver(config) {
    const {resolver} = normalizePageRouteConfig(config);
    if (resolver === false) {
        return undefined;
    }
    if (resolver !== undefined && typeof resolver !== 'function') {
        diag.warn(
            `Invalid "pageRoute.resolver" value: ${resolver}. It must be a function or false.`
        );
        return inferPageRoute;
    }
    return resolver ?? inferPageRoute;
}
