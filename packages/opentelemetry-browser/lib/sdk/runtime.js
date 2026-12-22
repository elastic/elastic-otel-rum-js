/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createSdkBus} from './bus.js';

/** @typedef {import('./bus.js').SdkBus} SdkBus */

/**
 * Shared wiring between SDK features (internal only).
 * @typedef {Object} SdkFeatureRuntime
 * @property {SdkBus} bus
 */

/**
 * @returns {SdkFeatureRuntime}
 */
export function createSdkFeatureRuntime() {
    return {
        bus: createSdkBus(),
    };
}
