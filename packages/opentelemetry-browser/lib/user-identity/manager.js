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
    isNonEmptyString,
    isPlainRecord,
    MAX_USER_ATTRIBUTES,
    MAX_USER_VALUE_LENGTH,
    prefixCustomAttributes,
    truncate,
} from './attributes.js';

export {MAX_USER_ATTRIBUTES, MAX_USER_VALUE_LENGTH};

/** @typedef {import('./persistence.js').ContextStore} ContextStore */

/**
 * @typedef {Object} UserIdentity
 * @property {string} id
 * @property {string} [email]
 * @property {string} [name]
 * @property {string} [account]
 * @property {Record<string, string | number | boolean>} [attributes] Custom
 *  attributes, added with the `elastic.user.attributes.` prefix.
 */

/**
 * @typedef {Record<string, string | number | boolean>} CustomAttributes Added
 *  with the `elastic.attributes.` prefix.
 */

/**
 * @typedef {Object} UserManagerOptions
 * @property {ContextStore} [store] keeps the state across page loads when
 *  the session is known
 */

const NO_ATTRIBUTES = Object.freeze({});

/**
 * Holds the identity of the current end-user and the custom attributes of the
 * application. They are applied to spans and log records by the processors
 * below, so they can change at any time (for example on login or logout),
 * unlike resource attributes.
 */
export class UserManager {
    /** @param {UserManagerOptions} [options] */
    constructor(options = {}) {
        this._store = options.store;
        /** @type {string | undefined} */
        this._sessionId = undefined;
        /** @type {import('@opentelemetry/api').Attributes} */
        this._user = NO_ATTRIBUTES;
        /** @type {import('@opentelemetry/api').Attributes} */
        this._custom = NO_ATTRIBUTES;
        /** @type {import('@opentelemetry/api').Attributes} */
        this._attributes = NO_ATTRIBUTES;
    }

    /**
     * Replaces the current identity. Requires a non-empty `id`. Invalid
     * optional fields, invalid custom attributes and custom attributes beyond
     * {@link MAX_USER_ATTRIBUTES} are ignored with a warning. Strings other
     * than `id` are truncated to {@link MAX_USER_VALUE_LENGTH} characters.
     * @param {UserIdentity} user
     */
    setUser(user) {
        if (!user || typeof user !== 'object' || !isNonEmptyString(user.id)) {
            diag.warn('setUser requires a non-empty string "id"');
            return;
        }
        /** @type {import('@opentelemetry/api').Attributes} */
        const attributes = {[ATTR_USER_ID]: user.id};
        /** @type {string[]} */
        const ignored = [];
        const optional = /** @type {const} */ ([
            ['email', ATTR_USER_EMAIL],
            ['name', ATTR_USER_FULL_NAME],
            ['account', ATTR_ELASTIC_USER_ACCOUNT],
        ]);
        for (const [key, attr] of optional) {
            const value = user[key];
            if (isNonEmptyString(value)) {
                attributes[attr] = truncate(value);
            } else if (value !== undefined) {
                ignored.push(key);
            }
        }

        const custom = user.attributes;
        if (custom !== undefined) {
            if (isPlainRecord(custom)) {
                Object.assign(
                    attributes,
                    prefixCustomAttributes(
                        custom,
                        ATTR_ELASTIC_USER_ATTRIBUTES_PREFIX,
                        ignored,
                        'attributes.'
                    )
                );
            } else {
                ignored.push('attributes');
            }
        }

        if (ignored.length > 0) {
            // Only keys: values may be personal data
            diag.warn(
                `setUser ignored invalid or extra fields: ${ignored.join(', ')}`
            );
        }
        this._user = attributes;
        this._update();
    }

    /** Removes the identity set with {@link UserManager.setUser}. */
    clearUser() {
        this._user = NO_ATTRIBUTES;
        this._update();
    }

    /**
     * Replaces the current custom attributes, which are not tied to a user.
     * Invalid entries and entries beyond {@link MAX_USER_ATTRIBUTES} are
     * ignored with a warning, as for the custom attributes of `setUser`.
     * @param {CustomAttributes} attributes
     */
    setAttributes(attributes) {
        if (!isPlainRecord(attributes)) {
            diag.warn('setAttributes requires an object');
            return;
        }
        /** @type {string[]} */
        const ignored = [];
        this._custom = prefixCustomAttributes(
            attributes,
            ATTR_ELASTIC_ATTRIBUTES_PREFIX,
            ignored,
            ''
        );
        if (ignored.length > 0) {
            diag.warn(
                `setAttributes ignored invalid or extra entries: ${ignored.join(', ')}`
            );
        }
        this._update();
    }

    /** Removes the attributes set with {@link UserManager.setAttributes}. */
    clearAttributes() {
        this._custom = NO_ATTRIBUTES;
        this._update();
    }

    /** @returns {import('@opentelemetry/api').Attributes} */
    getAttributes() {
        return this._attributes;
    }

    /**
     * Binds the state to a session. State persisted for that same session is
     * restored, unless the application already set some on this page. Anything
     * else in storage belongs to another session and is dropped.
     * @param {string} sessionId
     */
    startSession(sessionId) {
        this._sessionId = sessionId;
        if (!this._store) {
            return;
        }
        if (this._isEmpty()) {
            const restored = this._store.load(sessionId);
            if (restored) {
                this._user = restored.user;
                this._custom = restored.attributes;
                this._update();
                return;
            }
        }
        this._persist();
    }

    /**
     * Drops the persisted state, which must not outlive its session. The
     * state in memory is kept, as `endSession` does not clear it.
     */
    endSession() {
        this._sessionId = undefined;
        this._store?.remove();
    }

    /**
     * Clears the state in memory for good. What is persisted is left for the
     * session, which outlives this manager.
     */
    dispose() {
        this._store = undefined;
        this._user = NO_ATTRIBUTES;
        this._custom = NO_ATTRIBUTES;
        this._refresh();
    }

    _isEmpty() {
        return this._user === NO_ATTRIBUTES && this._custom === NO_ATTRIBUTES;
    }

    _update() {
        this._user = freezeOrEmpty(this._user);
        this._custom = freezeOrEmpty(this._custom);
        this._refresh();
        this._persist();
    }

    _refresh() {
        const merged = {...this._user, ...this._custom};
        // Frozen since the same object is handed to every span and log record
        this._attributes =
            Object.keys(merged).length === 0
                ? NO_ATTRIBUTES
                : Object.freeze(merged);
    }

    _persist() {
        if (!this._store || this._sessionId === undefined) {
            return;
        }
        if (this._isEmpty()) {
            this._store.remove();
            return;
        }
        this._store.save(this._sessionId, {
            user: this._user,
            attributes: this._custom,
        });
    }
}

/**
 * @param {import('@opentelemetry/api').Attributes} attributes
 * @returns {import('@opentelemetry/api').Attributes}
 */
function freezeOrEmpty(attributes) {
    return Object.keys(attributes).length === 0
        ? NO_ATTRIBUTES
        : Object.freeze(attributes);
}
