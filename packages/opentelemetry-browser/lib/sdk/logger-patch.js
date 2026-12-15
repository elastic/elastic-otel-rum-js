/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {logs} from '@opentelemetry/api';

/**
 * Patches `LoggerProvider.getLogger` so each logger's `enabled` consults the composed
 * {@link import('./sampler.js').LogSampler} and `emit` defers to `enabled` before the delegate.
 * See {@link LogSampler} for the sampling contract.
 * @param {import('@opentelemetry/api').LoggerProvider} loggerProvider
 * @param {import('./sampler.js').LogSampler} sampler
 * @returns {() => void} restores the original `getLogger`
 */
export function patchLoggerEmit(loggerProvider, sampler) {
    const loggers = new WeakSet();
    const loggerFn = loggerProvider.getLogger;
    loggerProvider.getLogger = function (name, version, options) {
        const logger = loggerFn.call(this, name, version, options);
        if (loggers.has(logger)) {
            return logger;
        }

        const emitFn = logger.emit;
        const enabledFn = logger.enabled;

        logger.enabled = function (options) {
            // `enabled` options overlap LogRecord; `emit` passes the full record here.
            if (!sampler.shouldSample(options ?? {})) {
                return false;
            }
            if (!enabledFn) {
                return true;
            }
            return enabledFn.call(this, options);
        };

        logger.emit = function (record) {
            if (!this.enabled(record)) {
                return;
            }
            emitFn.call(this, record);
        };

        loggers.add(logger);
        return logger;
    };
    return () => {
        loggerProvider.getLogger = loggerFn;
    };
}
