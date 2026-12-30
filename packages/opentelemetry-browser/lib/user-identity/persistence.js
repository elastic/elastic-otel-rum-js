/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

import {
    ATTR_ELASTIC_ATTRIBUTES_PREFIX,
    ATTR_ELASTIC_USER_ACCOUNT,
    ATTR_ELASTIC_USER_ATTRIBUTES_PREFIX,
    ATTR_USER_EMAIL,
    ATTR_USER_FULL_NAME,
    ATTR_USER_ID,
} from '../semconv.js';
import {
    isAttributeValue,
    isNonEmptyString,
    isPlainRecord,
    MAX_USER_ATTRIBUTES,
    truncate,
} from './attributes.js';

export const CONTEXT_STORAGE_KEY = 'elastic_otel_browser.context';

/**
 * Identity and custom attributes as stamped on telemetry (OTLP keys).
 * @typedef {Object} PersistedContext
 * @property {import('@opentelemetry/api').Attributes} user
 * @property {import('@opentelemetry/api').Attributes} attributes
 */

const FIXED_USER_KEYS = new Set([
    ATTR_USER_EMAIL,
    ATTR_USER_FULL_NAME,
    ATTR_ELASTIC_USER_ACCOUNT,
]);

/**
 * Keeps the identity and the custom attributes of a session across page
 * loads. The record is bound to the session id, so it is ignored once the
 * session it belongs to is over.
 */
export class ContextStore {
    /** @param {Storage} storage */
    constructor(storage) {
        this._storage = storage;
    }

    /**
     * @param {string} sessionId
     * @returns {PersistedContext | undefined} `undefined` when nothing usable
     *  is stored for that session
     */
    load(sessionId) {
        let raw;
        try {
            raw = this._storage.getItem(CONTEXT_STORAGE_KEY);
        } catch (err) {
            diag.debug('Context storage read failed', err);
            return undefined;
        }
        if (!raw) {
            return undefined;
        }
        return parseContext(raw, sessionId);
    }

    /**
     * @param {string} sessionId
     * @param {PersistedContext} context
     */
    save(sessionId, context) {
        try {
            this._storage.setItem(
                CONTEXT_STORAGE_KEY,
                JSON.stringify({sessionId, ...context})
            );
        } catch (err) {
            diag.debug('Context storage write failed', err);
        }
    }

    remove() {
        try {
            this._storage.removeItem(CONTEXT_STORAGE_KEY);
        } catch (err) {
            diag.debug('Context storage remove failed', err);
        }
    }
}

/**
 * The record lives in storage the page's visitor can edit, so it is
 * validated again with the same rules as the API input.
 * @param {string} raw
 * @param {string} sessionId
 * @returns {PersistedContext | undefined}
 */
function parseContext(raw, sessionId) {
    let stored;
    try {
        stored = JSON.parse(raw);
    } catch {
        return undefined;
    }
    if (!isPlainRecord(stored) || stored.sessionId !== sessionId) {
        return undefined;
    }
    const user = readRecord(
        stored.user,
        (key) =>
            key === ATTR_USER_ID ||
            FIXED_USER_KEYS.has(key) ||
            key.startsWith(ATTR_ELASTIC_USER_ATTRIBUTES_PREFIX),
        ATTR_ELASTIC_USER_ATTRIBUTES_PREFIX
    );
    const attributes = readRecord(
        stored.attributes,
        (key) => key.startsWith(ATTR_ELASTIC_ATTRIBUTES_PREFIX),
        ATTR_ELASTIC_ATTRIBUTES_PREFIX
    );
    // An identity without `user.id` is not valid, as in `setUser`
    return {
        user: isNonEmptyString(user[ATTR_USER_ID]) ? user : {},
        attributes,
    };
}

/**
 * @param {unknown} value
 * @param {(key: string) => boolean} accepts
 * @param {string} customPrefix keys with this prefix count against the limit
 * @returns {import('@opentelemetry/api').Attributes}
 */
function readRecord(value, accepts, customPrefix) {
    /** @type {import('@opentelemetry/api').Attributes} */
    const result = {};
    if (!isPlainRecord(value)) {
        return result;
    }
    let custom = 0;
    for (const [key, entry] of Object.entries(value)) {
        if (!accepts(key) || !isAttributeValue(entry)) {
            continue;
        }
        if (key.startsWith(customPrefix)) {
            if (
                key.length === customPrefix.length ||
                ++custom > MAX_USER_ATTRIBUTES
            ) {
                continue;
            }
        }
        result[key] =
            typeof entry === 'string' && key !== ATTR_USER_ID
                ? truncate(entry)
                : entry;
    }
    return result;
}
