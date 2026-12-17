/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createActionFeature} from '../action/feature.js';
import {createBrowserDimensionsFeature} from '../browser-dimensions/feature.js';
import {createFrustrationFeature} from '../frustration/feature.js';
import {createPageRouteFeature} from '../page-route/feature.js';
import {createReplayFeature} from '../replay/feature.js';
import {createSessionFeature} from '../session/feature.js';
import {createUserIdentityFeature} from '../user-identity/feature.js';

/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */

/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => Promise<void>[]} shutdown stops features in reverse order; may return pending promises
 */

/**
 * @typedef {Object} CreateSdkFeaturesDeps
 * @property {import('../replay/capture.js').ReplayRecorderFactory} [recorderFactory]
 */

/**
 * @param {import('../sdk.js').BrowserSdkConfiguration} config
 * @param {CreateSdkFeaturesDeps} [deps]
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config, deps = {}) {
    const session = createSessionFeature(config.session);
    const resolveSessionManager = () =>
        // @ts-expect-error - type does not reflect the property
        session.internals?.getManager?.() ?? undefined;

    /** @type {AnySdkFeature[]} */
    const features = [
        createUserIdentityFeature(),
        createPageRouteFeature(config.pageRoute),
        createBrowserDimensionsFeature(),
        createActionFeature(),
        createFrustrationFeature(config.frustration),
        session,
        createReplayFeature(config.replay, deps, {resolveSessionManager}),
    ];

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
            return pending;
        },
    };
}

/**
 * @param {SdkFeatureBundle} bundle
 * @returns {boolean}
 */
export function isReplayLogsPipelineEnabled(bundle) {
    const replay = bundle.features.find((f) => f.name === 'replay');
    // @ts-expect-error - type does not reflect the property
    return replay?.internals?.isLogsPipelineEnabled?.() ?? false;
}
