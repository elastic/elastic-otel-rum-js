/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./types.js').NormalizedReplayPrivacy} NormalizedReplayPrivacy */

export const DATA_ELASTIC_REPLAY_MASK = '[data-elastic-replay="mask"]';
export const DATA_ELASTIC_REPLAY_BLOCK = '[data-elastic-replay="block"]';
export const DATA_ELASTIC_REPLAY_IGNORE = '[data-elastic-replay="ignore"]';

/**
 * @param {string | undefined} configured
 * @param {string} builtin
 * @returns {string}
 */
function joinSelectors(configured, builtin) {
    if (configured) {
        return `${configured}, ${builtin}`;
    }
    return builtin;
}

/**
 * Maps normalized privacy settings to rrweb `record()` options.
 *
 * @param {NormalizedReplayPrivacy} privacy
 * @returns {import('rrweb').recordOptions<import('@rrweb/types').eventWithTime>}
 */
export function resolveRrwebRecordOptions(privacy) {
    /** @type {import('rrweb').recordOptions<import('@rrweb/types').eventWithTime>} */
    const options = {
        maskAllInputs: privacy.maskAllInputs,
        maskTextSelector: joinSelectors(
            privacy.maskTextSelector,
            DATA_ELASTIC_REPLAY_MASK
        ),
        blockSelector: joinSelectors(
            privacy.blockSelector,
            DATA_ELASTIC_REPLAY_BLOCK
        ),
        ignoreSelector: joinSelectors(undefined, DATA_ELASTIC_REPLAY_IGNORE),
    };
    if (privacy.blockClass) {
        options.blockClass = privacy.blockClass;
    }
    if (privacy.ignoreClass) {
        options.ignoreClass = privacy.ignoreClass;
    }
    if (privacy.maskInputOptions) {
        options.maskInputOptions = privacy.maskInputOptions;
    }
    return options;
}
