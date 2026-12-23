/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./config.js').SessionConfig} SessionConfig */
/** @typedef {import('./api.js').SessionApi} SessionApi */
/** @typedef {import('../sdk/feature.js').SdkComponents} SdkComponents */
import {EDOT_VERSION} from '../version.js';
import {normalizeSessionConfig} from './config.js';
import {resolveActivityEvents, trackUserActivity} from './activity.js';
import {createSessionManager, SessionManager} from './manager.js';
import {
    ATTR_SESSION_ID,
    ATTR_SESSION_PREVIOUS_ID,
    EVENT_SESSION_START,
} from '../semconv.js';
import {
    SessionLogAttributesProcessor,
    SessionLogSequenceProcessor,
    SessionSpanProcessor,
} from './processors.js';
import {NOOP_SESSION_API} from './api.js';
import {createSessionApi} from './api.js';
import {shouldExportSessionTelemetry} from './telemetry.js';

export {NOOP_SESSION_API};

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/** @type {import('../sdk/feature.js').SdkFeatureModule<SessionApi>} */
export const sessionFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {
            ...config,
            session: {...normalizeSessionConfig(config.session)},
        };
    },
    create(config, runtime) {
        const sessionConfig =
            /** @type {SessionConfig} */ (config.session) ?? {};

        /** @type {SessionManager | undefined} */
        let sessionManager = createSessionManager(sessionConfig);
        /** @type {() => void} */
        let stopActivityTracking = () => undefined;

        /** @type {SdkComponents} */
        let components = {};
        /** @type {import('@opentelemetry/api').Logger | undefined} */
        let resolvedLogger;

        if (sessionManager) {
            const manager = sessionManager;
            manager.addObserver({
                onSessionStarted(current, previous) {
                    runtime.bus.publish('session:start', current, previous);
                    if (
                        !resolvedLogger ||
                        !current.sampled ||
                        !manager.isCreatedHere(current.id)
                    ) {
                        return;
                    }
                    /** @type {import('@opentelemetry/api').Attributes} */
                    const attributes = {[ATTR_SESSION_ID]: current.id};
                    if (current.previousId) {
                        attributes[ATTR_SESSION_PREVIOUS_ID] =
                            current.previousId;
                    }
                    resolvedLogger.emit({
                        eventName: EVENT_SESSION_START,
                        attributes,
                    });
                },
                onSessionEnded(session) {
                    runtime.bus.publish('session:end', session);
                },
            });

            const spanSampler = {
                shouldSample() {
                    const exportTelemetry =
                        shouldExportSessionTelemetry(manager);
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
            const logAttributesProcessor = new SessionLogAttributesProcessor({
                manager,
            });
            const logSequenceProcessor = new SessionLogSequenceProcessor({
                manager,
            });

            components = {
                traces: {sampler: spanSampler, processors: [spanProcessor]},
                logs: {
                    sampler: logSampler,
                    processors: [logAttributesProcessor, logSequenceProcessor],
                },
            };
        }

        return {
            name: 'session',
            api: createSessionApi(() => sessionManager),
            components,
            start: function (deps) {
                if (!sessionManager) {
                    return;
                }
                resolvedLogger = deps.loggerProvider.getLogger(
                    EDOT_SCOPE_NAME,
                    EDOT_VERSION
                );
                sessionManager.start();
                stopActivityTracking = trackUserActivity(
                    sessionManager,
                    resolveActivityEvents(sessionConfig),
                    (event) => event.isTrusted,
                    (event) => {
                        runtime.bus.publish('session:activity', {
                            type: event.type,
                        });
                    }
                );
            },
            shutdown: function () {
                stopActivityTracking();
                sessionManager?.shutdown();
                sessionManager = undefined;
            },
        };
    },
};
