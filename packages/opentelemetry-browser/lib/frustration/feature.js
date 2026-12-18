/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./config.js').NormalizedFrustrationConfig} NormalizedFrustrationConfig */
/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */

import {EDOT_VERSION} from '../version.js';
import {normalizeFrustrationConfig} from './config.js';
import {startFrustrationDetection} from './dom.js';
import {RequestSpanProcessor} from './processor.js';

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/**
 * @param {NormalizedFrustrationConfig} config
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
function createFrustrationFeatureFromConfig(config) {
    if (!config.enabled) {
        return {
            name: 'frustration',
            api: {},
            components: {},
            start(_deps) {},
            shutdown() {},
        };
    }

    const frustrationConfig = config.ignoreSelectors
        ? {ignoreSelectors: config.ignoreSelectors}
        : {};

    /** @type {ReturnType<typeof startFrustrationDetection> | undefined} */
    let frustration;

    const requestProcessor = new RequestSpanProcessor({
        requestStarted: (span) => frustration?.requestStarted(span),
        requestEnded: (span) => frustration?.requestEnded(span),
    });

    return {
        name: 'frustration',
        api: {},
        components: {
            traces: {processors: [requestProcessor]},
        },
        start(deps) {
            frustration = startFrustrationDetection(
                deps.loggerProvider.getLogger(EDOT_SCOPE_NAME, EDOT_VERSION),
                frustrationConfig
            );
        },
        shutdown() {
            frustration?.stop();
            frustration = undefined;
        },
    };
}

/** @type {import('../sdk/feature.js').SdkFeatureModule<FeatureApi>} */
export const frustrationFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {
            ...config,
            frustration: normalizeFrustrationConfig(config.frustration),
        };
    },
    create(config, _runtime) {
        return createFrustrationFeatureFromConfig(
            /** @type {NormalizedFrustrationConfig} */ (
                config.frustration ?? normalizeFrustrationConfig(undefined)
            )
        );
    },
};
