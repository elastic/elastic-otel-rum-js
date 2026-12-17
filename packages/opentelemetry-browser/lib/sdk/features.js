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

/** @typedef {import('./feature.js').SdkFeature<import('./feature.js').FeatureApi>} AnySdkFeature */
/** @typedef {import('./feature.js').BrowserSdkConfigRecord} BrowserSdkConfigRecord */

/**
 * @typedef {Object} SdkFeatureBundle
 * @property {readonly AnySdkFeature[]} features registered features, in startup order
 * @property {() => Promise<void>[]} shutdown stops features in reverse order; may return pending promises
 */

/** @typedef {import('../sdk.js').BrowserSdkConfiguration} BrowserSdkConfiguration */

/**
 * @param {BrowserSdkConfiguration} config
 * @returns {BrowserSdkConfigRecord}
 */
function normalizeSdkConfiguration(config) {
    /** @type {BrowserSdkConfigRecord} */
    let normalized = {...config};
    normalized = userIdentityFeature.normalizeConfig(normalized);
    normalized = pageRouteFeature.normalizeConfig(normalized);
    normalized = browserDimensionsFeature.normalizeConfig(normalized);
    normalized = actionFeature.normalizeConfig(normalized);
    normalized = frustrationFeature.normalizeConfig(normalized);
    normalized = sessionFeature.normalizeConfig(normalized);
    normalized = replayFeature.normalizeConfig(normalized);
    return normalized;
}

/**
 * @param {BrowserSdkConfiguration} config
 * @returns {SdkFeatureBundle}
 */
export function createSdkFeatures(config) {
    const normalized = normalizeSdkConfiguration(config);

    const session = sessionFeature.create(normalized);
    const resolveSessionManager = () =>
        // @ts-expect-error - type does not reflect the property
        session.internals?.getManager?.() ?? undefined;

    /** @type {AnySdkFeature[]} */
    const features = [
        userIdentityFeature.create(normalized),
        pageRouteFeature.create(normalized),
        browserDimensionsFeature.create(normalized),
        actionFeature.create(normalized),
        frustrationFeature.create(normalized),
        session,
        replayFeature.create(normalized, {resolveSessionManager}),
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