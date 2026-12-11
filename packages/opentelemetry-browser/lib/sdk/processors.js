/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

/**
 * Span processor that proxies the methos to the ones in the array.
 * It keeps the array reference so processors can grow or shrink.
 * @param {import('@opentelemetry/sdk-trace').SpanProcessor[]} processors
 * @returns {import('@opentelemetry/sdk-trace').SpanProcessor}
 */
export function createSdkSpanProcessor(processors) {
    return {
        onStart: function (span, parentContext) {
            for (const p of processors) {
                try {
                    p.onStart(span, parentContext);
                } catch (startErr) {
                    diag.warn('Span processor onStart failed', startErr);
                }
            }
        },
        onEnding: function (span) {
            for (const p of processors) {
                try {
                    p.onEnding?.(span);
                } catch (endingErr) {
                    diag.warn('Span processor onEnding failed', endingErr);
                }
            }
        },
        onEnd: function (span) {
            for (const p of processors) {
                try {
                    p.onEnd(span);
                } catch (endErr) {
                    diag.warn('Span processor onEnd failed', endErr);
                }
            }
        },
        forceFlush: async function () {
            const results = await Promise.allSettled(
                processors.map((p) => p.forceFlush())
            );

            for (const result of results) {
                if (result.status === 'rejected') {
                    return Promise.reject(result.reason);
                }
            }
            return Promise.resolve();
        },
        shutdown: async function () {
            const results = await Promise.allSettled(
                processors.map((p) => p.shutdown())
            );

            for (const result of results) {
                if (result.status === 'rejected') {
                    return Promise.reject(result.reason);
                }
            }
            return Promise.resolve();
        },
    };
}

/**
 * Runs `processor` only when `predicate(logRecord)` is true.
 *
 * @param {(logRecord: import('@opentelemetry/sdk-logs').ReadWriteLogRecord) => boolean} predicate
 * @param {import('@opentelemetry/sdk-logs').LogRecordProcessor} processor
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor}
 */
export function createFilteredLogRecordProcessor(predicate, processor) {
    return {
        onEmit: function (logRecord, context) {
            if (!predicate(logRecord)) {
                return;
            }
            processor.onEmit(logRecord, context);
        },
        forceFlush: async function (options) {
            if (processor.forceFlush) {
                return processor.forceFlush(options);
            }
            return Promise.resolve();
        },
        shutdown: async function () {
            if (processor.shutdown) {
                return processor.shutdown();
            }
            return Promise.resolve();
        },
    };
}

/**
 * Log record processor that proxies `onEmit` to the processors in the array.
 * It keeps the array reference so processors can grow or shrink.
 * @param {import('@opentelemetry/sdk-logs').LogRecordProcessor[]} processors
 * @returns {import('@opentelemetry/sdk-logs').LogRecordProcessor}
 */
export function createSdkLogRecordProcessor(processors) {
    return {
        onEmit: function (logRecord, context) {
            for (const p of processors) {
                try {
                    p.onEmit(logRecord, context);
                } catch (emitErr) {
                    diag.warn('LogRecord processor onEmit failed', emitErr);
                }
            }
        },
        forceFlush: async function (options) {
            const results = await Promise.allSettled(
                processors.map((p) => p.forceFlush(options))
            );

            for (const result of results) {
                if (result.status === 'rejected') {
                    return Promise.reject(result.reason);
                }
            }
            return Promise.resolve();
        },
        shutdown: async function () {
            const results = await Promise.allSettled(
                processors.map((p) => p.shutdown())
            );

            for (const result of results) {
                if (result.status === 'rejected') {
                    return Promise.reject(result.reason);
                }
            }
            return Promise.resolve();
        },
    };
}
