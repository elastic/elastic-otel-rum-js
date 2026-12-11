/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {ATTR_SESSION_SEQUENCE} from '../semconv.js';
import {sessionToAttributes} from './state.js';

/** @typedef {import('./manager.js').SessionManager} SessionManager */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */

/**
 * @typedef {Object} SessionSpanProcessorOptions
 * @property {SessionManager} manager
 */

/**
 * Adds session attributes on span start.
 * @implements {SpanProcessor}
 */
export class SessionSpanProcessor {
    /** @param {SessionSpanProcessorOptions} options */
    constructor(options) {
        this._manager = options.manager;
    }
    /**
     * @param {import('@opentelemetry/sdk-trace').Span} span
     */
    onStart(span) {
        const session = this._manager.getSession();
        span.setAttributes(telemetrySessionAttributes(this._manager, session));
    }
    onEnd() {}
    forceFlush() {
        return Promise.resolve();
    }
    shutdown() {
        return Promise.resolve();
    }
}

/**
 * @typedef {Object} SessionLogAttributesProcessorOptions
 * @property {SessionManager} manager
 */

/**
 * Adds session attributes (without `session.sequence`) on log emit. Must be
 * registered before exporting processors since records become read-only after
 * all `onEmit` calls.
 * @implements {LogRecordProcessor}
 */
export class SessionLogAttributesProcessor {
    /** @param {SessionLogAttributesProcessorOptions} options */
    constructor(options) {
        this._manager = options.manager;
    }
    /**
     * @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord
     */
    onEmit(logRecord) {
        const session = this._manager.getSession();
        logRecord.setAttributes(sessionLogAttributes(this._manager, session));
    }
    forceFlush() {
        return Promise.resolve();
    }
    shutdown() {
        return Promise.resolve();
    }
}

/**
 * @typedef {Object} SessionLogSequenceProcessorOptions
 * @property {SessionManager} manager
 */

/**
 * Adds `session.sequence` on log emit when a session is active. Register after
 * {@link SessionLogAttributesProcessor} and before exporting processors.
 * @implements {LogRecordProcessor}
 */
export class SessionLogSequenceProcessor {
    /** @param {SessionLogSequenceProcessorOptions} options */
    constructor(options) {
        this._manager = options.manager;
    }
    /**
     * @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord
     */
    onEmit(logRecord) {
        const session = this._manager.getSession();
        const sequenceAttributes = sessionSequenceAttributes(
            this._manager,
            session
        );
        if (Object.keys(sequenceAttributes).length > 0) {
            logRecord.setAttributes(sequenceAttributes);
        }
    }
    forceFlush() {
        return Promise.resolve();
    }
    shutdown() {
        return Promise.resolve();
    }
}

/**
 * @param {SessionManager} manager
 * @param {import('./state.js').SessionState | undefined} session
 * @returns {import('@opentelemetry/api').Attributes}
 */
function sessionLogAttributes(manager, session) {
    return sessionToAttributes(session, manager.getTabId());
}

/**
 * @param {SessionManager} manager
 * @param {import('./state.js').SessionState | undefined} session
 * @returns {import('@opentelemetry/api').Attributes}
 */
function sessionSequenceAttributes(manager, session) {
    if (!session) {
        return {};
    }
    const sequence = manager.nextSequence(session.id);
    if (sequence === undefined) {
        return {};
    }
    return {[ATTR_SESSION_SEQUENCE]: sequence};
}

/**
 * Session attributes for traces including `session.sequence`.
 * @param {SessionManager} manager
 * @param {import('./state.js').SessionState | undefined} session
 */
function telemetrySessionAttributes(manager, session) {
    return {
        ...sessionLogAttributes(manager, session),
        ...sessionSequenceAttributes(manager, session),
    };
}
