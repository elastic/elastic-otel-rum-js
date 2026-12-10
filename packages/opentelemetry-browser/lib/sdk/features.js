/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createActionFeature} from '../action/feature.js';
import {createBrowserDimensionsFeature} from '../browser-dimensions/feature.js';
import {createFrustrationFeature} from '../frustration/feature.js';
import {createPageRouteFeature} from '../page-route/feature.js';
import {createSessionFeature} from '../session/feature.js';
import {createUserIdentityFeature} from '../user-identity/feature.js';

/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */

/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => void} shutdown
 */

/**
 * @param {import('../sdk.js').BrowserSdkConfiguration} config
 * @param {{ sessionManager?: import('../session/manager.js').SessionManager }} [runtime]
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config, runtime = {}) {
    /** @type {AnySdkFeature[]} */
    const features = [
        createUserIdentityFeature(),
        createPageRouteFeature(config.pageRoute),
        createBrowserDimensionsFeature(),
        createActionFeature(),
        createFrustrationFeature(config.frustration),
        createSessionFeature(config.session, runtime),
        // NOTE: add here other features
    ];

    return {
        features,
        shutdown() {
            for (const feature of features) {
                feature.shutdown();
            }
        },
    };
}
