/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createSessionFeature} from '../session/feature.js';
import {createUserIdentityFeature} from '../user-identity/feature.js';
import {resolveFeatureConfig} from './feature-config.js';

/** @typedef {import('./feature.js').SdkFeature<any>} AnySdkFeature */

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
    const sessionConfig =
        /** @type {import('../session/config.js').SessionConfig | undefined} */ (
            resolveFeatureConfig('sessions', config)
        );
    /** @type {AnySdkFeature[]} */
    const features = [
        createUserIdentityFeature(),
        createSessionFeature(sessionConfig),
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
