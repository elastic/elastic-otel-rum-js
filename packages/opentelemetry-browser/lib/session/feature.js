/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./config.js').SessionConfig} SessionConfig */
/** @typedef {import('./api.js').SessionApi} SessionApi */
/** @typedef {import('../sdk/feature.js').SdkComponents} SdkComponents */

import {logs} from '@opentelemetry/api';

import {EDOT_VERSION} from '../version.js';
import {resolveActivityEvents, trackUserActivity} from './activity.js';
import {createSessionManager, SessionManager} from './manager.js';
import {
    ATTR_SESSION_ID,
    ATTR_SESSION_PREVIOUS_ID,
    ATTR_URL_FULL,
    EVENT_SESSION_START,
} from '../semconv.js';
import {SessionLogRecordProcessor, SessionSpanProcessor} from './processors.js';
import {NOOP_SESSION_API} from './api.js';
import {createSessionApi} from './api.js';
import {shouldExportSessionTelemetry} from './telemetry.js';

export {NOOP_SESSION_API};

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/**
 * @param {SessionConfig | undefined} config
 * @returns {import('../sdk/feature.js').SdkFeature<SessionApi>}
 */
export function createSessionFeature(config) {
    /** @type {SessionConfig | undefined} */
    const sessionConfig = config;
    /** @type {SessionManager | undefined} */
    let sessionManager = createSessionManager(config);
    /** @type {() => void} */
    let stopActivityTracking = () => undefined;

    /** @type {SdkComponents} */
    let components = {};

    if (sessionManager) {
        const manager = sessionManager;
        manager.addObserver({
            onSessionStarted(session) {
                if (!session.sampled || !manager.isCreatedHere(session.id)) {
                    return;
                }
                /** @type {import('@opentelemetry/api').Attributes} */
                const attributes = {[ATTR_SESSION_ID]: session.id};
                if (session.previousId) {
                    attributes[ATTR_SESSION_PREVIOUS_ID] = session.previousId;
                }
                // A session can start on a page that is already loaded (after
                // an inactivity timeout or `endSession()` in a single page
                // app), with no navigation event to tell where it began.
                const href = globalThis.location?.href;
                if (href) {
                    attributes[ATTR_URL_FULL] = href;
                }
                logs.getLogger(EDOT_SCOPE_NAME, EDOT_VERSION).emit({
                    eventName: EVENT_SESSION_START,
                    attributes,
                });
            },
        });

        const spanSampler = {
            shouldSample() {
                const exportTelemetry = shouldExportSessionTelemetry(manager);
                return {decision: exportTelemetry ? 2 : 0};
            },
        };
        const spanProcessor = new SessionSpanProcessor({
            manager,
        });
        const logSampler = {
            shouldSample() {
                return shouldExportSessionTelemetry(manager);
            },
        };
        const logProcessor = new SessionLogRecordProcessor({
            manager,
        });

        components = {
            traces: {sampler: spanSampler, processors: [spanProcessor]},
            logs: {sampler: logSampler, processors: [logProcessor]},
        };
    }

    return {
        name: 'session',
        api: createSessionApi(() => sessionManager),
        components,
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
        },
    };
}
