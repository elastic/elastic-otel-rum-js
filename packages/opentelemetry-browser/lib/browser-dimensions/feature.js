/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
    BrowserDimensionsLogRecordProcessor,
    BrowserDimensionsSpanProcessor,
} from './processors.js';

/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */

/** @typedef {Record<string, never>} BrowserDimensionsFeatureConfig */

/**
 * @param {BrowserDimensionsFeatureConfig} _config
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
function createBrowserDimensionsFeatureFromConfig(_config) {
    return {
        name: 'browser-dimensions',
        api: {},
        components: {
            traces: {
                processors: [new BrowserDimensionsSpanProcessor()],
            },
            logs: {
                processors: [new BrowserDimensionsLogRecordProcessor()],
            },
        },
        start(_deps) {},
        shutdown() {},
    };
}

/** @type {import('../sdk/feature.js').SdkFeatureModule<FeatureApi>} */
export const browserDimensionsFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {...config};
    },
    create(_config, _runtime) {
        return createBrowserDimensionsFeatureFromConfig({});
    },
};
