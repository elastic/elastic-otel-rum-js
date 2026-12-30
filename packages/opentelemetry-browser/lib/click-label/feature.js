/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */

import {createClickTracker} from './click-tracker.js';
import {normalizeClickLabelsConfig} from './config.js';
import {buildMaskedSelector} from './masked-selector.js';
import {ClickNameLogRecordProcessor} from './processor.js';

/** @type {import('../sdk/feature.js').SdkFeatureModule<FeatureApi>} */
export const clickLabelFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {
            ...config,
            clickLabels: normalizeClickLabelsConfig(config.clickLabels),
        };
    },
    create(config, _runtime) {
        // No click records to name
        // A value that is not a list is reported and ignored by the SDK factory
        if (
            Array.isArray(config.disableInstrumentations) &&
            config.disableInstrumentations.includes('user-action')
        ) {
            return {
                name: 'click-label',
                api: {},
                components: {},
                start(_deps) {},
                shutdown() {},
            };
        }

        const tracker = createClickTracker();
        const processor = new ClickNameLogRecordProcessor({
            tracker,
            resolveOptions: {
                mode: normalizeClickLabelsConfig(config.clickLabels),
                maskedSelector: buildMaskedSelector(config.replay?.privacy),
            },
        });

        return {
            name: 'click-label',
            api: {},
            components: {logs: {processors: [processor]}},
            start(_deps) {
                tracker.start();
            },
            shutdown() {
                tracker.stop();
            },
        };
    },
};
