/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('../session/state.js').SessionInfo} SessionInfo */
/** @typedef {import('../sdk/runtime.js').SdkFeatureRuntime} SdkFeatureRuntime */

import {createReplayCapture} from './capture.js';
import {normalizeReplayConfig} from './config.js';
import {createRrwebRecorder} from './rrweb-recorder.js';
import {resolveExportsWithoutSession} from '../session/config.js';

/** @type {import('./capture.js').ReplayRecorderFactory} */
const recorderFactory = createRrwebRecorder;

/**
 * @param {NormalizedReplayConfig | undefined} replayConfig
 * @returns {boolean}
 */
export function isReplayLogsPipelineEnabledForConfig(replayConfig) {
    return (
        !!replayConfig?.enabled && typeof globalThis.window !== 'undefined'
    );
}

/**
 * @param {NormalizedReplayConfig} replayConfig
 * @param {SdkFeatureRuntime} runtime
 * @returns {import('../sdk/feature.js').SdkFeature<FeatureApi>}
 */
function createReplayFeatureFromConfig(replayConfig, runtime) {
    /** @type {import('./capture.js').ReplayCapture | undefined} */
    let capture;
    /** @type {SessionInfo | undefined} */
    let activeSession;
    /** @type {SessionInfo | undefined} */
    let pendingSessionStart;
    /** @type {(() => void)[]} */
    let unsubscribeBus = [];

    const stopCapture = () => {
        if (!capture) {
            return;
        }
        void capture.stop();
    };

    const startCapture = () => {
        if (!capture || !replayConfig.enabled) {
            return;
        }
        capture.start();
    };

    const startWhenExportsWithoutSession = () => {
        if (!replayConfig.exportsWithoutSession) {
            return;
        }
        activeSession = undefined;
        startCapture();
    };

    /**
     * @param {SessionInfo} current
     */
    const onSessionStart = (current) => {
        pendingSessionStart = current;
        if (!capture) {
            return;
        }
        stopCapture();
        activeSession = current;
        if (current.sampled) {
            startCapture();
        }
    };

    /**
     * @param {SessionInfo} _session
     */
    const onSessionEnd = (_session) => {
        pendingSessionStart = undefined;
        if (!capture) {
            return;
        }
        stopCapture();
        activeSession = undefined;
        startWhenExportsWithoutSession();
    };

    const {bus} = runtime;
    unsubscribeBus = [
        bus.subscribe('session:start', onSessionStart),
        bus.subscribe('session:end', onSessionEnd),
    ];

    return {
        name: 'replay',
        api: {},
        components: {},
        start(depsStart) {
            if (!isReplayLogsPipelineEnabledForConfig(replayConfig)) {
                return;
            }
            if (capture) {
                stopCapture();
                capture = undefined;
            }
            capture = createReplayCapture({
                config: replayConfig,
                recorderFactory,
                loggerProvider: depsStart.loggerProvider,
            });
            if (pendingSessionStart) {
                onSessionStart(pendingSessionStart);
                return;
            }
            if (activeSession?.sampled) {
                startCapture();
                return;
            }
            startWhenExportsWithoutSession();
        },
        shutdown() {
            for (const unsub of unsubscribeBus) {
                unsub();
            }
            unsubscribeBus = [];
            pendingSessionStart = undefined;
            activeSession = undefined;
            if (!capture) {
                return;
            }
            const pending = capture.stop();
            capture = undefined;
            return pending;
        },
    };
}

/** @type {import('../sdk/feature.js').SdkFeatureModule<FeatureApi> & {create: (config: import('../sdk/feature.js').BrowserSdkConfigRecord, runtime: SdkFeatureRuntime) => import('../sdk/feature.js').SdkFeature<FeatureApi>}} */
export const replayFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        const replay = {
            ...normalizeReplayConfig(config.replay),
            exportsWithoutSession: resolveExportsWithoutSession(
                /** @type {import('../session/config.js').SessionConfig | undefined} */ (
                    config.session
                )
            ),
        };
        return {
            ...config,
            replay,
        };
    },
    create(config, runtime) {
        const replayConfig =
            /** @type {NormalizedReplayConfig | undefined} */ (config.replay) ??
            normalizeReplayConfig(undefined);
        return createReplayFeatureFromConfig(replayConfig, runtime);
    },
};