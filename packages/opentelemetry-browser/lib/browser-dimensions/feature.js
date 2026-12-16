/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
    BrowserDimensionsLogRecordProcessor,
    BrowserDimensionsSpanProcessor,
} from './processors.js';

/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */

/**
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
export function createBrowserDimensionsFeature() {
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
