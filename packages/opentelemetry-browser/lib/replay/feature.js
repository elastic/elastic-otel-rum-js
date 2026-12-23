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
        return {
            ...config,
            replay: normalizeReplayConfig(config.replay),
        };
    },
    create(config, runtime) {
        const replayConfig =
            /** @type {NormalizedReplayConfig} */ (config.replay) ??
            normalizeReplayConfig(undefined);

        /** @type {import('./capture.js').ReplayCapture | undefined} */
        let capture;
        /** @type {SessionInfo | undefined} */
        let currentSession;
        /** @type {(() => void)[]} */
        let unsubscribeBus = [];
        /** @type {(() => void)[]} */
        let stopVisibilityListeners = [];
        /**
         * Recording must not run until the tab is visible and a session:activity
         * arrives (hidden tab at load, or pause after hide).
         * @type {boolean}
         */
        let visibilityInteractionGate = false;
        /** @type {boolean} */
        let resumePending = false;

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

        const tryResumeAfterActivity = () => {
            const doc = globalThis.document;
            if (
                !resumePending ||
                !currentSession?.sampled ||
                doc?.visibilityState !== 'visible'
            ) {
                return;
            }
            resumePending = false;
            visibilityInteractionGate = false;
            startCapture();
        };

        const onDocumentHidden = () => {
            if (!currentSession?.sampled) {
                return;
            }
            stopCapture();
            visibilityInteractionGate = true;
            resumePending = false;
        };

        const onDocumentVisible = () => {
            const doc = globalThis.document;
            if (
                !currentSession?.sampled ||
                !visibilityInteractionGate ||
                doc?.visibilityState !== 'visible'
            ) {
                return;
            }
            resumePending = true;
        };

        const attachVisibilityListeners = () => {
            const win = globalThis.window;
            const doc = globalThis.document;
            if (!win || !doc) {
                return;
            }
            const onVisibilityChange = () => {
                if (doc.visibilityState === 'hidden') {
                    onDocumentHidden();
                } else {
                    onDocumentVisible();
                }
            };
            const hideOptions = {capture: true};
            doc.addEventListener(
                'visibilitychange',
                onVisibilityChange,
                hideOptions
            );
            win.addEventListener('pagehide', onDocumentHidden, hideOptions);
            stopVisibilityListeners = [
                () => {
                    doc.removeEventListener(
                        'visibilitychange',
                        onVisibilityChange,
                        hideOptions
                    );
                },
                () => {
                    win.removeEventListener(
                        'pagehide',
                        onDocumentHidden,
                        hideOptions
                    );
                },
            ];
        };

        const detachVisibilityListeners = () => {
            for (const stop of stopVisibilityListeners) {
                stop();
            }
            stopVisibilityListeners = [];
        };

        const beginSampledSession = () => {
            resumePending = false;
            const doc = globalThis.document;
            if (doc?.visibilityState === 'hidden') {
                visibilityInteractionGate = true;
                return;
            }
            visibilityInteractionGate = false;
            startCapture();
        };

        /**
         * @param {SessionInfo} current
         */
        const onSessionStart = (current) => {
            currentSession = current;
            if (!capture) {
                return;
            }
            stopCapture();
            if (current.sampled) {
                beginSampledSession();
            }
        };

        /**
         * @param {SessionInfo} _session
         */
        const onSessionEnd = (_session) => {
            currentSession = undefined;
            visibilityInteractionGate = false;
            resumePending = false;
            stopCapture();
        };

        const {bus} = runtime;
        unsubscribeBus = [
            bus.subscribe('session:start', onSessionStart),
            bus.subscribe('session:end', onSessionEnd),
            bus.subscribe('session:activity', () => {
                tryResumeAfterActivity();
            }),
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
                detachVisibilityListeners();
                attachVisibilityListeners();
                capture = createReplayCapture({
                    config: replayConfig,
                    recorderFactory,
                    loggerProvider: depsStart.loggerProvider,
                });
                if (currentSession?.sampled) {
                    beginSampledSession();
                }
            },
            shutdown() {
                for (const unsub of unsubscribeBus) {
                    unsub();
                }
                unsubscribeBus = [];
                detachVisibilityListeners();
                currentSession = undefined;
                visibilityInteractionGate = false;
                resumePending = false;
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
