/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {actionFeature} from '../action/feature.js';
import {browserDimensionsFeature} from '../browser-dimensions/feature.js';
import {frustrationFeature} from '../frustration/feature.js';
import {pageRouteFeature} from '../page-route/feature.js';
import {replayFeature} from '../replay/feature.js';
import {sessionFeature} from '../session/feature.js';
import {userIdentityFeature} from '../user-identity/feature.js';
import {createSdkFeatureRuntime} from './runtime.js';

/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */
/** @typedef {import('./feature.js').BrowserSdkConfigRecord} BrowserSdkConfigRecord */
/** @typedef {import('./feature.js').SdkFeatureModule} SdkFeatureModule */
/** @typedef {import('./feature.js').SdkFeature} SdkFeature */
/** @typedef {import('./feature.js').FeatureApi} FeatureApi */

/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => Promise<void>[]} shutdown stops features in reverse order; may return pending promises
 */

/** @typedef {import('../sdk.js').BrowserSdkConfiguration} BrowserSdkConfiguration */

/** @type {readonly SdkFeatureModule[]} */
export const defaultSdkFeatureModules = [
    userIdentityFeature,
    pageRouteFeature,
    browserDimensionsFeature,
    actionFeature,
    frustrationFeature,
    sessionFeature,
    replayFeature,
];

/**
 * @param {BrowserSdkConfiguration} config
 * @param {readonly SdkFeatureModule[]} featureModules
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatureBundle(config, featureModules) {
    const runtime = createSdkFeatureRuntime();
    /** @type {BrowserSdkConfigRecord} */
    let normalized = {...config};
    for (const featureModule of featureModules) {
        normalized = featureModule.normalizeConfig(normalized);
    }

    /** @type {SdkFeature<FeatureApi>[]} */
    const features = featureModules.map((featureModule) =>
        featureModule.create(normalized, runtime)
    );

    return {
        features,
        shutdown() {
            /** @type {Promise<void>[]} */
            const pending = [];
            for (let i = features.length - 1; i >= 0; i--) {
                try {
                    const result = features[i].shutdown();
                    if (
                        result &&
                        typeof (/** @type {Promise<void>} */ (result).then) ===
                            'function'
                    ) {
                        pending.push(result);
                    }
                } catch (err) {
                    pending.push(Promise.reject(err));
                }
            }
            runtime.bus.clear();
            return pending;
        },
    };
}

/**
 * @param {BrowserSdkConfiguration} config
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config) {
    return createSdkFeatureBundle(config, defaultSdkFeatureModules);
}
