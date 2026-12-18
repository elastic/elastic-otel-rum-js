/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./config.js').PageRouteConfig} PageRouteConfig */
/** @typedef {import('./api.js').PageRouteApi} PageRouteApi */
/** @typedef {import('../sdk/feature.js').SdkComponents} SdkComponents */

import {NOOP_PAGE_ROUTE_API, createPageRouteApi} from './api.js';
import {normalizePageRouteConfig, resolvePageRouteResolver} from './config.js';
import {PageRouteManager} from './manager.js';
import {
    PageRouteLogRecordProcessor,
    PageRouteSpanProcessor,
} from './processors.js';

export {NOOP_PAGE_ROUTE_API};

/**
 * @param {PageRouteConfig} config
 * @returns {import('../sdk/feature.js').SdkFeature<PageRouteApi>}
 */
function createPageRouteFeatureFromConfig(config) {
    /** @type {PageRouteManager | undefined} */
    let pageRouteManager = new PageRouteManager();
    const manager = pageRouteManager;
    manager.setResolver(resolvePageRouteResolver(config));

    const spanProcessor = new PageRouteSpanProcessor({manager});
    const logProcessor = new PageRouteLogRecordProcessor({manager});

    /** @type {SdkComponents} */
    const components = {
        traces: {processors: [spanProcessor]},
        logs: {processors: [logProcessor]},
    };

    return {
        name: 'page-route',
        api: createPageRouteApi(() => pageRouteManager),
        components,
        start(_deps) {},
        shutdown() {
            pageRouteManager?.setResolver(undefined);
            pageRouteManager?.setRoute(undefined);
            pageRouteManager = undefined;
        },
    };
}

/** @type {import('../sdk/feature.js').SdkFeatureModule<PageRouteApi>} */
export const pageRouteFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {
            ...config,
            pageRoute: {...normalizePageRouteConfig(config.pageRoute)},
        };
    },
    create(config, _runtime) {
        return createPageRouteFeatureFromConfig(config.pageRoute ?? {});
    },
};
