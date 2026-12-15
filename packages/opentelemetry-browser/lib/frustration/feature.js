/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./config.js').FrustrationConfig} FrustrationConfig */
/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */

import {logs} from '@opentelemetry/api';

import {EDOT_VERSION} from '../version.js';
import {resolveFrustrationConfig} from './config.js';
import {startFrustrationDetection} from './dom.js';
import {RequestSpanProcessor} from './processor.js';

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/**
 * @param {boolean | FrustrationConfig | undefined} config
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
export function createFrustrationFeature(config) {
    const frustrationConfig = resolveFrustrationConfig(config);

    if (!frustrationConfig) {
        return {
            name: 'frustration',
            api: {},
            components: {},
            start(_deps) {},
            shutdown() {},
        };
    }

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
        start(_deps) {
            frustration = startFrustrationDetection(
                logs.getLogger(EDOT_SCOPE_NAME, EDOT_VERSION),
                frustrationConfig
            );
        },
        shutdown() {
            frustration?.stop();
            frustration = undefined;
        },
    };
}
