/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('../sdk/feature.js').FeatureApi} FeatureApi */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('../session/state.js').SessionInfo} SessionInfo */
import {createReplayCapture} from './capture.js';
import {normalizeReplayConfig} from './config.js';
import {createRrwebRecorder} from './rrweb-recorder.js';

/** @type {import('./capture.js').ReplayRecorderFactory} */
const recorderFactory = createRrwebRecorder;

/** @type {import('../sdk/feature.js').SdkFeatureModule<FeatureApi>} */
export const replayFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        let exportsWithoutSession = true;
        let sampleRate = config.session?.sampleRate;
        if (typeof sampleRate === 'number' && !isNaN(sampleRate)) {
            sampleRate = Math.min(Math.max(sampleRate, 0), 1);
            sampleRate = Math.round(sampleRate * 10000) / 10000;
            exportsWithoutSession = sampleRate === 1;
        }

        const replay = {
            ...normalizeReplayConfig(config.replay),
            exportsWithoutSession,
        };
        return {
            ...config,
            replay,
        };
    },
    create(config, runtime) {
        const replayConfig =
            /** @type {NormalizedReplayConfig} */ (config.replay) ??
            normalizeReplayConfig(undefined);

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
                if (
                    !replayConfig.enabled ||
                    typeof globalThis.window === 'undefined'
                ) {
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
    },
};
