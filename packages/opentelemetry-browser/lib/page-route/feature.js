/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./config.js').PageRouteConfig} PageRouteConfig */
/** @typedef {import('./api.js').PageRouteApi} PageRouteApi */
/** @typedef {import('../sdk/feature.js').SdkComponents} SdkComponents */

import {NOOP_PAGE_ROUTE_API, createPageRouteApi} from './api.js';
import {resolvePageRouteResolver} from './config.js';
import {PageRouteManager} from './manager.js';
import {
    PageRouteLogRecordProcessor,
    PageRouteSpanProcessor,
} from './processors.js';

export {NOOP_PAGE_ROUTE_API};

/**
 * @param {PageRouteConfig | undefined} config
 * @returns {import('../sdk/feature.js').SdkFeature<PageRouteApi>}
 */
export function createPageRouteFeature(config) {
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
