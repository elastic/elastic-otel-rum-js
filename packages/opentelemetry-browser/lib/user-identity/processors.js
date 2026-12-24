/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./manager.js').UserManager} UserManager */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */

/**
 * @typedef {Object} UserSpanProcessorOptions
 * @property {UserManager} manager
 */

/**
 * Adds user attributes on span start.
 * @implements {SpanProcessor}
 */
export class UserSpanProcessor {
    /** @type {string} */
    name = 'UserSpanProcessor';

    /** @param {UserSpanProcessorOptions} options */
    constructor(options) {
        this._manager = options.manager;
    }
    /** @param {import('@opentelemetry/sdk-trace').Span} span */
    onStart(span) {
        span.setAttributes(this._manager.getAttributes());
    }
    onEnd() {}
    forceFlush() {
        return Promise.resolve();
    }
    shutdown() {
        return Promise.resolve();
    }
}

/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */

/**
 * @typedef {Object} UserLogRecordProcessorOptions
 * @property {UserManager} manager
 */

/**
 * Adds user attributes on log emit. Must be registered before exporting
 * processors since records become read-only after all `onEmit` calls.
 * @implements {LogRecordProcessor}
 */
export class UserLogRecordProcessor {
    /** @type {string} */
    name = 'UserLogRecordProcessor';

    /** @param {UserLogRecordProcessorOptions} options */
    constructor(options) {
        this._manager = options.manager;
    }
    /** @param {{setAttributes: (attrs: import('@opentelemetry/api').Attributes) => unknown}} logRecord */
    onEmit(logRecord) {
        logRecord.setAttributes(this._manager.getAttributes());
    }
    forceFlush() {
        return Promise.resolve();
    }
    shutdown() {
        return Promise.resolve();
    }
}
