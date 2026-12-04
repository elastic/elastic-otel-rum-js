/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

/** @typedef {import('./types.js').NormalizedReplayPrivacy} NormalizedReplayPrivacy */

export const DATA_ELASTIC_REPLAY_MASK = '[data-elastic-replay="mask"]';
export const DATA_ELASTIC_REPLAY_BLOCK = '[data-elastic-replay="block"]';
export const DATA_ELASTIC_REPLAY_IGNORE = '[data-elastic-replay="ignore"]';

/** @returns {boolean} */
function canValidateSelectors() {
    return (
        typeof document !== 'undefined' &&
        typeof document.createDocumentFragment === 'function'
    );
}

/** @param {string} selector */
function isValidSelector(selector) {
    try {
        document.createDocumentFragment().querySelector(selector);
        return true;
    } catch {
        return false;
    }
}

/**
 * @param {string} configured
 * @param {string} optionName
 * @returns {string[]}
 */
function validatedConfiguredParts(configured, optionName) {
    const trimmed = configured.trim();
    if (!trimmed) {
        return [];
    }
    if (!canValidateSelectors()) {
        return [trimmed];
    }
    if (isValidSelector(trimmed)) {
        return [trimmed];
    }
    /** @type {string[]} */
    const valid = [];
    for (const part of trimmed.split(',')) {
        const selector = part.trim();
        if (!selector) {
            continue;
        }
        if (isValidSelector(selector)) {
            valid.push(selector);
        } else {
            diag.warn(
                `Invalid selector "${selector}" in replay.privacy.${optionName}; ignoring.`
            );
        }
    }
    return valid;
}

/**
 * @param {string} builtin
 * @param {string | undefined} configured
 * @param {string} optionName
 * @returns {string}
 */
function buildSelectorList(builtin, configured, optionName) {
    const parts = [builtin];
    if (configured) {
        parts.push(...validatedConfiguredParts(configured, optionName));
    }
    return parts.join(', ');
}

/** @typedef {import('./types.js').RrwebRecordOptions} RrwebRecordOptions */

/**
 * Maps normalized privacy settings to rrweb `record()` options.
 *
 * @param {NormalizedReplayPrivacy} privacy
 * @returns {RrwebRecordOptions}
 */
export function resolveRrwebRecordOptions(privacy) {
    /** @type {import('rrweb').recordOptions<import('@rrweb/types').eventWithTime>} */
    const options = {
        maskAllInputs: privacy.maskAllInputs,
        maskTextSelector: buildSelectorList(
            DATA_ELASTIC_REPLAY_MASK,
            privacy.maskTextSelector,
            'maskTextSelector'
        ),
        blockSelector: buildSelectorList(
            DATA_ELASTIC_REPLAY_BLOCK,
            privacy.blockSelector,
            'blockSelector'
        ),
        ignoreSelector: DATA_ELASTIC_REPLAY_IGNORE,
    };
    if (privacy.blockClass) {
        options.blockClass = privacy.blockClass;
    }
    if (privacy.ignoreClass) {
        options.ignoreClass = privacy.ignoreClass;
    }
    if (privacy.maskInputOptions) {
        options.maskInputOptions =
            privacy.maskAllInputs === false
                ? {password: true, ...privacy.maskInputOptions}
                : privacy.maskInputOptions;
    }
    return options;
}
