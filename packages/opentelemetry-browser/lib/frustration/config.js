/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

/**
 * @typedef {Object} FrustrationConfig
 * @property {string[]} [ignoreSelectors] Clicks on elements matching these
 *  CSS selectors, or inside them, are not reported.
 */

/**
 * @typedef {Object} NormalizedFrustrationConfig
 * @property {boolean} enabled
 * @property {string[]} [ignoreSelectors]
 */

/**
 * @param {unknown} config
 * @returns {NormalizedFrustrationConfig}
 */
export function normalizeFrustrationConfig(config) {
    if (config === false) {
        return {enabled: false};
    }
    if (config === undefined || config === true) {
        return {enabled: true};
    }
    if (
        typeof config !== 'object' ||
        config === null ||
        Array.isArray(config)
    ) {
        diag.warn(
            `Invalid "frustration" configuration. Frustration signals are reported without ignored selectors.`
        );
        return {enabled: true};
    }
    const selectors = /** @type {FrustrationConfig} */ (config).ignoreSelectors;
    if (selectors === undefined) {
        return {enabled: true};
    }
    if (
        Array.isArray(selectors) &&
        selectors.every((s) => typeof s === 'string' && s.length > 0)
    ) {
        return {enabled: true, ignoreSelectors: [...selectors]};
    }
    diag.warn(
        `Invalid "frustration" configuration. Frustration signals are reported without ignored selectors.`
    );
    return {enabled: true};
}

/**
 * @param {boolean | FrustrationConfig | undefined} config
 * @returns {FrustrationConfig | undefined} undefined when disabled
 */
export function resolveFrustrationConfig(config) {
    const normalized = normalizeFrustrationConfig(config);
    if (!normalized.enabled) {
        return undefined;
    }
    const {enabled: _enabled, ...rest} = normalized;
    return rest;
}
