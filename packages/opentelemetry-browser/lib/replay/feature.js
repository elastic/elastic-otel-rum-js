/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('../session/manager.js').SessionManager} SessionManager */

import {createReplayCapture} from './capture.js';
import {normalizeReplayConfig} from './config.js';
import {createRrwebRecorder} from './rrweb-recorder.js';

/**
 * @typedef {Object} ReplayFeatureWiring
 * @property {() => SessionManager | undefined} resolveSessionManager
 */

/*
 * NOTE: wiring should not go away. The plan would be:
 * - sdk start function will be a composition of features
 *   const startBrowserSdk = composeFeatures(session, action, replay, ...);
 * - replay will depend on sessions being sampled so session:start and
 *   session:end will signal when to start and stop recording.
 */

/** @type {import('./capture.js').ReplayRecorderFactory} */
const recorderFactory = createRrwebRecorder;

/**
 * @param {NormalizedReplayConfig} replayConfig
 * @param {ReplayFeatureWiring} wiring
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
function createReplayFeatureFromConfig(replayConfig, wiring) {
    /** @type {import('./capture.js').ReplayCapture | undefined} */
    let capture;

    /** @returns {boolean} */
    const isLogsPipelineEnabled = () =>
        replayConfig.enabled &&
        !!wiring.resolveSessionManager() &&
        typeof globalThis.window !== 'undefined';

    return {
        name: 'replay',
        api: {},
        components: {},
        internals: {
            isLogsPipelineEnabled,
        },
        start(depsStart) {
            if (!isLogsPipelineEnabled()) {
                return;
            }
            const sessionManager = wiring.resolveSessionManager();
            if (!sessionManager) {
                return;
            }
            if (capture) {
                void capture.stop();
                capture = undefined;
            }
            capture = createReplayCapture({
                config: replayConfig,
                recorderFactory,
                sessionManager,
                loggerProvider: depsStart.loggerProvider,
            });
            capture.start();
        },
        shutdown() {
            if (!capture) {
                return;
            }
            const pending = capture.stop();
            capture = undefined;
            return pending;
        },
    };
}

/** @type {import('../sdk/feature.js').SdkFeatureModule<FeatureApi> & {create: (config: import('../sdk/feature.js').BrowserSdkConfigRecord, wiring: ReplayFeatureWiring) => import('../sdk/feature.js').SdkFeature<FeatureApi>}} */
export const replayFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {
            ...config,
            replay: {...normalizeReplayConfig(config.replay)},
        };
    },
    create(config, wiring) {
        const replayConfig =
            /** @type {NormalizedReplayConfig | undefined} */ (config.replay) ??
            normalizeReplayConfig(undefined);
        return createReplayFeatureFromConfig(replayConfig, wiring);
    },
};