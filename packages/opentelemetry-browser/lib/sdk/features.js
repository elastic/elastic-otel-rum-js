/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createSessionFeature} from '../session/feature.js';

/** @typedef {import('./feature.js').SdkFeature<any, any>} AnySdkFeature */

/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => void} shutdown
 */

/**
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures() {
    /** @type {AnySdkFeature[]} */
    const features = [createSessionFeature()];

    return {
        features,
        shutdown() {
            for (const feature of features) {
                feature.shutdown();
            }
        },
    };
}
