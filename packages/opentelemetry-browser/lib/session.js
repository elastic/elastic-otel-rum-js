/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

// Session components live in `./session/`, this module is their entry point.

/** @typedef {import('./session/config.js').SessionConfig} SessionConfig */
/** @typedef {import('./session/state.js').SessionInfo} SessionInfo */
/** @typedef {import('./session/state.js').SessionState} SessionState */
/** @typedef {import('./session/api.js').SessionApi} SessionApi */
/** @typedef {import('./session/manager.js').SessionManagerOptions} SessionManagerOptions */
/** @typedef {import('./session/sampler.js').SamplingResult} SamplingResult */
/** @typedef {import('./session/processors.js').SpanProcessor} SpanProcessor */
/** @typedef {import('./session/processors.js').SessionSpanProcessorOptions} SessionSpanProcessorOptions */
/** @typedef {import('./session/processors.js').LogRecordProcessor} LogRecordProcessor */
/** @typedef {import('./session/processors.js').SessionLogRecordProcessorOptions} SessionLogRecordProcessorOptions */

import {logs} from '@opentelemetry/api';

import {EDOT_VERSION} from './version.js';
import {resolveActivityEvents, trackUserActivity} from './session/activity.js';
import {createSessionManager, SessionManager} from './session/manager.js';
import {
    ATTR_SESSION_ID,
    ATTR_SESSION_PREVIOUS_ID,
    EVENT_SESSION_START,
} from './semconv.js';
import {
    SessionLogRecordProcessor,
    SessionSpanProcessor,
} from './session/processors.js';
import {createSessionApi} from './session/api.js';
import {shouldExportSessionTelemetry} from './session/telemetry.js';

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/**
 * @returns {import('./sdk/feature.js').SdkFeature<SessionConfig | undefined, SessionApi>}
 */
export function createSessionFeature() {
    /** @type {SessionManager | undefined} */
    let sessionManager;
    /** @type {SessionConfig | undefined} */
    let sessionConfig;
    /** @type {() => void} */
    let stopActivityTracking = () => undefined;

    return {
        name: 'sessions',
        api: createSessionApi(() => sessionManager),
        getComponents: function (config) {
            sessionConfig = config;
            sessionManager = createSessionManager(config);
            if (!sessionManager) {
                return {};
            }

            sessionManager.addObserver({
                onSessionStarted(session) {
                    if (
                        !session.sampled ||
                        !sessionManager?.isCreatedHere(session.id)
                    ) {
                        return;
                    }
                    /** @type {import('@opentelemetry/api').Attributes} */
                    const attributes = {[ATTR_SESSION_ID]: session.id};
                    if (session.previousId) {
                        attributes[ATTR_SESSION_PREVIOUS_ID] =
                            session.previousId;
                    }
                    logs.getLogger(EDOT_SCOPE_NAME, EDOT_VERSION).emit({
                        eventName: EVENT_SESSION_START,
                        attributes,
                    });
                },
            });

            const spanSampler = {
                shouldSample() {
                    const exportTelemetry =
                        sessionManager &&
                        shouldExportSessionTelemetry(sessionManager);
                    return {decision: exportTelemetry ? 2 : 0};
                },
            };
            const spanProcessor = new SessionSpanProcessor({
                manager: sessionManager,
            });
            const logSampler = {
                shouldSample() {
                    return (
                        !!sessionManager &&
                        shouldExportSessionTelemetry(sessionManager)
                    );
                },
            };
            const logProcessor = new SessionLogRecordProcessor({
                manager: sessionManager,
            });

            return {
                traces: {sampler: spanSampler, processors: [spanProcessor]},
                logs: {sampler: logSampler, processors: [logProcessor]},
            };
        },
        start: function () {
            if (!sessionManager) {
                return;
            }
            sessionManager.start();
            stopActivityTracking = trackUserActivity(
                sessionManager,
                resolveActivityEvents(sessionConfig)
            );
        },
        shutdown: function () {
            stopActivityTracking();
            sessionManager?.shutdown();
            sessionManager = undefined;
            sessionConfig = undefined;
        },
    };
}
