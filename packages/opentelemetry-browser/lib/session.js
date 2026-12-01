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
import {
    resolveActivityEvents,
    trackUserActivity,
} from './session/activity.js';
import {createSessionManager, SessionManager} from './session/manager.js';
import { ATTR_SESSION_ID, ATTR_SESSION_PREVIOUS_ID, EVENT_SESSION_START } from './semconv.js';
import {
    SessionLogRecordProcessor,
    SessionSpanProcessor,
} from './session/processors.js';
import { createSessionApi } from './session/api.js';

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';
const edotLogger = logs.getLogger(EDOT_SCOPE_NAME, EDOT_VERSION);
/** @type {SessionManager | undefined} */
let sessionManager;

/** @type {() => void} */
let stopActivityTracking = () => undefined;
/**
 * @type {import('./sdk.js').SdkFeature<{session: SessionConfig}>}
 */
export const sessionFeature = {
    api: {...createSessionApi(sessionManager)},
    start: function (config) {
        sessionManager = createSessionManager(config.session);
        if (!sessionManager) {
            return {};
        }
        // Report when session starts
        sessionManager.addObserver({
            onSessionStarted(session) {
                // Tabs sharing the session are told too, only its creator reports it
                if (!session.sampled || !sessionManager?.isCreatedHere(session.id)) {
                    return;
                }
                /** @type {import('@opentelemetry/api').Attributes} */
                const attributes = {[ATTR_SESSION_ID]: session.id};
                if (session.previousId) {
                    attributes[ATTR_SESSION_PREVIOUS_ID] = session.previousId;
                }
                edotLogger.emit({
                    eventName: EVENT_SESSION_START,
                    attributes,
                });
            },
        });

        // Components for the traces signal
        const sampler = {
            shouldSample() {
                const session = sessionManager?.getSession();
                const isSampled = session
                    ? session.sampled
                    : sessionManager?.exportsWithoutSession();
                return {decision: isSampled ? 2 : 0};
            }
        };
        const spanProcessor = new SessionSpanProcessor({ manager: sessionManager });

        // Components for logs
        const logProcessor = new SessionLogRecordProcessor({ manager: sessionManager });
        // Maybe a better way to control the loggers would be to provide a `LoggerConfigurator`
        // but the `startLogsSdk` function does not offer the option to pass it through.
        // Solution for now is to wrap the `getLogger` method and patch the `enabled` method
        // so is aware of the session when called.
        const loggerProvider = logs.getLoggerProvider();
        const loggers = new WeakSet();
        const loggerFn = loggerProvider.getLogger;
        loggerProvider.getLogger = function (name, version, options) {
            const logger = loggerFn.call(this, name, version, options);
            if (loggers.has(logger)) {
                return logger;
            }

            logger.enabled = function () {
                const session = sessionManager?.getSession();
                return session
                    ? session.sampled
                    : !!sessionManager?.exportsWithoutSession();
            };
            loggers.add(logger);
            return logger;
        };

        // Start eagerly so `session.start` is emitted on load rather than with
        // the first piece of telemetry.
        sessionManager.start();
        stopActivityTracking = trackUserActivity(sessionManager, resolveActivityEvents(config.session));

        return {
            traces: { sampler, processors: [spanProcessor] },
            logs: { processors: [logProcessor ]},
        };
    },
    shutdown: function () {
        stopActivityTracking();
        sessionManager?.shutdown();
    }
};
