/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */
/** @typedef {import('./types.js').ReplayConfig} ReplayConfig */
/** @typedef {import('./capture.js').ReplayRecorderFactory} ReplayRecorderFactory */
/** @typedef {import('../session/manager.js').SessionManager} SessionManager */

import {createReplayCapture} from './capture.js';
import {resolveReplayConfig} from './config.js';

/**
 * @typedef {Object} ReplayFeatureDeps
 * @property {ReplayRecorderFactory} [recorderFactory]
 */

/**
 * @typedef {Object} ReplayFeatureWiring
 * @property {() => SessionManager | undefined} resolveSessionManager
 */

/*
 * NOTE: deps and wiring should not go away. The plan would be:
 * - the feature will have the rr-web dependency
 * - sdk start function will be a composition of features
 *   const startBrowserSdk = composeFeatures(session, action, replay, ...);
 * - replay will depend on sessions being sampled so session:start and
 *   session:end will signal when to start and stop recording.
 */

/**
 * @param {ReplayConfig | undefined} config
 * @param {ReplayFeatureDeps} deps
 * @param {ReplayFeatureWiring} wiring
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
export function createReplayFeature(config, deps, wiring) {
    const replayConfig = resolveReplayConfig(config, deps.recorderFactory);

    /** @type {import('./capture.js').ReplayCapture | undefined} */
    let capture;

    /** @returns {boolean} */
    const isLogsPipelineEnabled = () =>
        replayConfig.enabled &&
        !!deps.recorderFactory &&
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
            if (!sessionManager || !deps.recorderFactory) {
                return;
            }
            if (capture) {
                void capture.stop();
                capture = undefined;
            }
            capture = createReplayCapture({
                config: replayConfig,
                recorderFactory: deps.recorderFactory,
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
