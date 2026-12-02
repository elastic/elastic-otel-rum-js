/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {logs} from '@opentelemetry/api';

/**
 * Wraps loggers from the global provider so `emit` respects the composed sampler.
 * Instrumentation should obtain loggers via `getLogger` after the SDK applies this patch.
 * @param {import('./sampler.js').LogSampler} sampler
 * @returns {() => void} restores the original `getLogger`
 */
export function patchLoggerEmit(sampler) {
    const loggerProvider = logs.getLoggerProvider();
    const loggers = new WeakSet();
    const loggerFn = loggerProvider.getLogger;
    loggerProvider.getLogger = function (name, version, options) {
        const logger = loggerFn.call(this, name, version, options);
        if (loggers.has(logger)) {
            return logger;
        }

        const emitFn = logger.emit;
        logger.emit = function (record) {
            if (sampler.shouldSample(record)) {
                emitFn.call(this, record);
            }
        };
        loggers.add(logger);
        return logger;
    };
    return () => {
        loggerProvider.getLogger = loggerFn;
    };
}
