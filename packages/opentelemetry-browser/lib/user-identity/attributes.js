/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** Custom attributes beyond this count are ignored */
export const MAX_USER_ATTRIBUTES = 20;
/** Longer string values are truncated, `user.id` excepted */
export const MAX_USER_VALUE_LENGTH = 256;

/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isNonEmptyString(value) {
    return typeof value === 'string' && value.length > 0;
}

/**
 * Same rule as the fixed fields for strings: empty ones are dropped.
 * @param {unknown} value
 * @returns {value is string | number | boolean}
 */
export function isAttributeValue(value) {
    return (
        isNonEmptyString(value) ||
        typeof value === 'boolean' ||
        (typeof value === 'number' && Number.isFinite(value))
    );
}

/** @param {string} value */
export function truncate(value) {
    return value.length > MAX_USER_VALUE_LENGTH
        ? value.slice(0, MAX_USER_VALUE_LENGTH)
        : value;
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
export function isPlainRecord(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validates application provided custom attributes and prefixes their keys.
 * Invalid entries and entries beyond {@link MAX_USER_ATTRIBUTES} are skipped
 * and their keys are added to `ignored`, never their values, which may be
 * personal data.
 * @param {Record<string, unknown>} custom
 * @param {string} prefix OTLP key prefix added to every accepted key
 * @param {string[]} ignored receives `${ignoredLabel}${key}` of skipped entries
 * @param {string} ignoredLabel
 * @returns {import('@opentelemetry/api').Attributes}
 */
export function prefixCustomAttributes(custom, prefix, ignored, ignoredLabel) {
    /** @type {import('@opentelemetry/api').Attributes} */
    const attributes = {};
    let count = 0;
    for (const [key, value] of Object.entries(custom)) {
        if (
            key.length === 0 ||
            !isAttributeValue(value) ||
            count === MAX_USER_ATTRIBUTES
        ) {
            ignored.push(`${ignoredLabel}${key}`);
            continue;
        }
        attributes[prefix + key] =
            typeof value === 'string' ? truncate(value) : value;
        count++;
    }
    return attributes;
}
