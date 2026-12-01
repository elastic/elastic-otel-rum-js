/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {startBrowserSdk as startBrowserSdkCore} from './sdk.js';
import {createRrwebRecorder} from './replay/rrweb-recorder.js';

/** @typedef {import('./sdk.js').BrowserSdkConfiguration} BrowserSdkConfiguration */
/** @typedef {import('./sdk.js').BrowserSdk} BrowserSdk */
/** @typedef {import('./sdk.js').StartBrowserSdkDeps} StartBrowserSdkDeps */

/**
 * @param {BrowserSdkConfiguration} cfg
 * @param {StartBrowserSdkDeps} [deps]
 * @returns {BrowserSdk}
 */
export function startBrowserSdk(cfg = {}, deps = {}) {
    return startBrowserSdkCore(cfg, {
        ...deps,
        recorderFactory: deps.recorderFactory ?? createRrwebRecorder,
    });
}
