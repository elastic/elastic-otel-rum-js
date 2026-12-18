/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./api.js').ActionApi} ActionApi */

import {EDOT_VERSION} from '../version.js';
import {NOOP_ACTION_API, createActionApi} from './api.js';

export {NOOP_ACTION_API};

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/** @typedef {Record<string, never>} ActionFeatureConfig */

/**
 * @param {ActionFeatureConfig} _config
 * @returns {import('../sdk/feature.js').SdkFeature<ActionApi>}
 */
function createActionFeatureFromConfig(_config) {
    /** @type {import('@opentelemetry/api').Logger | undefined} */
    let resolvedLogger;

    return {
        name: 'action',
        api: createActionApi(() => resolvedLogger),
        components: {},
        start(deps) {
            resolvedLogger = deps.loggerProvider.getLogger(
                EDOT_SCOPE_NAME,
                EDOT_VERSION
            );
        },
        shutdown() {
            resolvedLogger = undefined;
        },
    };
}

/** @type {import('../sdk/feature.js').SdkFeatureModule<ActionApi>} */
export const actionFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {...config};
    },
    create(_config, _runtime) {
        return createActionFeatureFromConfig({});
    },
};
