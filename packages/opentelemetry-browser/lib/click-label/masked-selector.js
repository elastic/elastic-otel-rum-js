/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

// Same markers the session replay recorder uses to mask or block elements
const REPLAY_MASK_SELECTOR = '[data-elastic-replay="mask"]';
const REPLAY_BLOCK_SELECTOR = '[data-elastic-replay="block"]';

/**
 * Selector of the elements the app marks as sensitive for session replay, so
 * their text is not used as a label whether replay is on or not.
 * @param {import('../replay/types.js').ReplayPrivacyConfig | undefined} privacy
 * @returns {string}
 */
export function buildMaskedSelector(privacy) {
    return [
        REPLAY_MASK_SELECTOR,
        REPLAY_BLOCK_SELECTOR,
        ...validSelectors(privacy?.maskTextSelector),
        ...validSelectors(privacy?.blockSelector),
        ...blockClassSelector(privacy?.blockClass),
    ].join(',');
}

/**
 * Invalid selectors are dropped here because the replay recorder reports them,
 * and one of them would make every lookup throw.
 * @param {string | string[] | undefined} selectors
 * @returns {string[]}
 */
function validSelectors(selectors) {
    const list = typeof selectors === 'string' ? [selectors] : selectors;
    if (!Array.isArray(list)) {
        return [];
    }
    return list.filter(
        (selector) => typeof selector === 'string' && isValidSelector(selector)
    );
}

/**
 * @param {string | undefined} blockClass
 * @returns {string[]}
 */
function blockClassSelector(blockClass) {
    if (typeof blockClass !== 'string' || blockClass.length === 0) {
        return [];
    }
    const selector = `[class~="${blockClass.replace(/["\\]/g, '\\$&')}"]`;
    return isValidSelector(selector) ? [selector] : [];
}

/** @param {string} selector */
function isValidSelector(selector) {
    if (selector.length === 0) {
        return false;
    }
    if (
        typeof document === 'undefined' ||
        typeof document.createDocumentFragment !== 'function'
    ) {
        return true;
    }
    try {
        document.createDocumentFragment().querySelector(selector);
        return true;
    } catch {
        return false;
    }
}
