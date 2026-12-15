/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {DiagLogLevel} from '@opentelemetry/api';

let _logLevel = DiagLogLevel.INFO;
const logLevelMap = {
    ALL: DiagLogLevel.ALL,
    VERBOSE: DiagLogLevel.VERBOSE,
    DEBUG: DiagLogLevel.DEBUG,
    INFO: DiagLogLevel.INFO,
    WARN: DiagLogLevel.WARN,
    ERROR: DiagLogLevel.ERROR,
    NONE: DiagLogLevel.NONE,
};

// As a hack for occasional unergonomic diag logging from upstream OTel JS, we
// sometimes filter out specific log messages. This should be used sparingly,
// and each case should ideally have an upstream issue to remove it or downgrade
// the log level.
const FILTER_OUT_DIAG_WARN_MESSAGES = [
    // EDOT do not pass URLs to the upstream SDKs on purpose so it controls the exporters
    // - logs: https://github.com/open-telemetry/opentelemetry-browser/blob/59eaaa43a383b41522cef4d5fa7caf481c2b11d6/packages/sdk/src/logs/startLogsSdk.ts#L48
    'Export configuration URL is missing. Configured processors should handle LogRecord exports.',
    // - traces: https://github.com/open-telemetry/opentelemetry-browser/blob/59eaaa43a383b41522cef4d5fa7caf481c2b11d6/packages/sdk/src/traces/startTracesSdk.ts#L53
    'Export configuration URL is missing. Configured processors should handle Span exports.',
];

/**
 * @param {Object} config
 * @param {string} config.logLevel
 * @returns {import('@opentelemetry/api').DiagLogger}
 */
export function createLogger(config) {
    /** @type {keyof typeof import('@opentelemetry/api').DiagLogLevel} */
    // @ts-expect-error - we handle any other string that is not a log level
    _logLevel = logLevelMap[config.logLevel.toUpperCase()];

    if (_logLevel == null) {
        console.warn(
            `Unknown log level "${config.logLevel}", expected one of ${Object.keys(logLevelMap)}, using default`
        );
        _logLevel = logLevelMap.INFO;
    }

    const logFns = {
        error: makeLogFunction(logLevelMap.ERROR, console.error.bind(console)),
        warn: makeLogFunction(logLevelMap.WARN, console.error.bind(console)),
        info: makeLogFunction(logLevelMap.INFO, console.log.bind(console)),
        debug: makeLogFunction(logLevelMap.DEBUG, console.log.bind(console)),
        verbose: makeLogFunction(
            logLevelMap.VERBOSE,
            console.trace.bind(console)
        ),
    };

    return {
        error: logFns.error,
        warn: (msg, ...args) => {
            if (FILTER_OUT_DIAG_WARN_MESSAGES.includes(msg)) {
                return;
            }
            logFns.warn(msg, ...args);
        },
        info: logFns.info,
        debug: logFns.debug,
        verbose: logFns.verbose,
    };
}

/**
 * Build a log emitter function for level minLevel. I.e. this is the
 * creator of `log.info`, `log.error`, etc.
 *
 * @param {number} minLevel
 * @param {(...args: any[]) => void} emitFn
 * @returns {function(...any): void}
 */
function makeLogFunction(minLevel, emitFn) {
    return function LOG(...args) {
        const shouldLog = _logLevel >= minLevel;
        if (args.length === 0) {
            // `log.<level>()`
            return shouldLog;
        }

        if (shouldLog) {
            emitFn(...args);
        }
    };
}
