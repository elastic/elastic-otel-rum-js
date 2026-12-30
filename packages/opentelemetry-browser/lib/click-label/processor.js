/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
    ATTR_BROWSER_CSS_SELECTOR,
    ATTR_BROWSER_USER_ACTION_NAME,
    ATTR_BROWSER_USER_ACTION_NAME_SOURCE,
    EVENT_BROWSER_USER_ACTION_CLICK,
} from '../semconv.js';
import {resolveClickName} from './resolve.js';

/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/** @typedef {import('./click-tracker.js').ClickTracker} ClickTracker */
/** @typedef {import('./resolve.js').ResolveClickNameOptions} ResolveClickNameOptions */

/**
 * @typedef {Object} ClickNameLogRecordProcessorOptions
 * @property {ClickTracker} tracker
 * @property {ResolveClickNameOptions} resolveOptions
 */

/**
 * Adds `browser.user_action.name` and `browser.user_action.name_source` to
 * the click log records. Must be registered before exporting processors since
 * records become read-only after all `onEmit` calls.
 * @implements {LogRecordProcessor}
 */
export class ClickNameLogRecordProcessor {
    /** @type {string} */
    name = 'ClickNameLogRecordProcessor';

    /** @param {ClickNameLogRecordProcessorOptions} options */
    constructor({tracker, resolveOptions}) {
        this._tracker = tracker;
        this._resolveOptions = resolveOptions;
    }

    /** @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord */
    onEmit(logRecord) {
        if (logRecord.eventName !== EVENT_BROWSER_USER_ACTION_CLICK) {
            return;
        }
        const {attributes} = logRecord;
        const target = this._tracker.targetOf(attributes);
        const resolved =
            target && resolveClickName(target, this._resolveOptions);
        if (resolved) {
            logRecord.setAttributes({
                [ATTR_BROWSER_USER_ACTION_NAME]: resolved.name,
                [ATTR_BROWSER_USER_ACTION_NAME_SOURCE]: resolved.source,
            });
            return;
        }
        const selector = attributes[ATTR_BROWSER_CSS_SELECTOR];
        if (typeof selector === 'string' && selector.length > 0) {
            logRecord.setAttributes({
                [ATTR_BROWSER_USER_ACTION_NAME]: selector,
                [ATTR_BROWSER_USER_ACTION_NAME_SOURCE]: 'selector',
            });
        }
    }

    forceFlush() {
        return Promise.resolve();
    }

    shutdown() {
        return Promise.resolve();
    }
}
