/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createActionFeature} from '../action/feature.js';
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
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config) {
    /** @type {Record<string, (config: any) => AnySdkFeature>} */
    const featuresMap = {
        userIdentity: createUserIdentityFeature,
        pageRoute: createPageRouteFeature,
        action: createActionFeature,
        session: createSessionFeature,
        // NOTE: add here other features
    };

    /** @type {AnySdkFeature[]} */
    const features = Object.entries(featuresMap).map(([name, factory]) => {
        // @ts-expect-error - TS types name as stirng and not a key of the object
        return factory(config[name]);
    });

    return {
        features,
        shutdown() {
            for (const feature of features) {
                feature.shutdown();
            }
        },
    };
}
