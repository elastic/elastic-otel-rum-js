/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @param {unknown} arr
 * @param {(item: unknown) => boolean} isValidItem
 * @returns
 */
export function isValidArray(arr, isValidItem) {
    if (Array.isArray(arr)) {
        return arr.every(isValidItem);
    }
    return false;
}

/**
 * Returns a new URL with the path appended. Joins both parts with exactly one
 * slash, whether or not the URL pathname ends with one or the path starts with one.
 * @param {URL} url
 * @param {string} path
 */
export function appendPath(url, path) {
    const result = new URL(url.href);
    result.pathname = `${result.pathname.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
    return result;
}

/**
 * Retuns URL object if the value is valud and has http/https protocol
 * @param {unknown} value
 * @param {string} name option name used in the error message
 * @returns {URL}
 */
function parseUrl(value, name) {
    /** @type {URL} */
    let url;
    try {
        url = new URL(/** @type {string} */ (value) || '');
    } catch (_err) {
        throw new Error(
            `The value "${value}" for "${name}" configuration is not an URL.`
        );
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error(
            `The value "${value}" for "${name}" must have http or https protocol.`
        );
    }
    return url;
}

/**
 * Resolves the export URL of each signal. A per-signal URL is used as is. Any
 * signal without one gets the signal path appended to the base `url`.
 * @param {{url?: string; tracesUrl?: string; logsUrl?: string}} [exportConfig]
 * @returns {{tracesUrl: string; logsUrl: string}}
 * @throws {Error} when a value that is going to be used is not a valid URL
 */
export function resolveExportUrls(exportConfig) {
    const {url, tracesUrl, logsUrl} = exportConfig ?? {};
    /** @type {URL | undefined} */
    let base;

    /**
     * @param {string | undefined} override
     * @param {string} option
     * @param {string} path
     * @returns {string}
     */
    const resolve = (override, option, path) => {
        if (override !== undefined) {
            return parseUrl(override, `exportConfig.${option}`).href;
        }
        base ??= parseUrl(url, 'exportConfig.url');
        return appendPath(base, path).href;
    };

    return {
        tracesUrl: resolve(tracesUrl, 'tracesUrl', 'v1/traces'),
        logsUrl: resolve(logsUrl, 'logsUrl', 'v1/logs'),
    };
}
