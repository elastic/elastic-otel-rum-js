/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {startBrowserSdkWithDeps} from './sdk.js';

/** @typedef {import('./browser-sdk-configuration.js').BrowserSdkConfiguration} BrowserSdkConfiguration */
/** @typedef {import('./browser-sdk-configuration.js').BrowserSdk} BrowserSdk */

/**
 * @param {BrowserSdkConfiguration} [cfg]
 * @returns {BrowserSdk}
 */
export function startBrowserSdk(cfg = {}) {
    return startBrowserSdkWithDeps(cfg, {});
}
