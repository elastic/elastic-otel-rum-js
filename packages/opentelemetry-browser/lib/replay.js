/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./replay/types.js').ReplayConfig} ReplayConfig */
/** @typedef {import('./replay/types.js').ReplayPrivacyConfig} ReplayPrivacyConfig */
/** @typedef {import('./replay/types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('./replay/types.js').NormalizedReplayPrivacy} NormalizedReplayPrivacy */

export {
    DEFAULT_REPLAY_ERROR_SAMPLE_RATE,
    DEFAULT_REPLAY_SAMPLE_RATE,
    REPLAY_REQUIRES_BUNDLE_MSG,
    defaultReplayPrivacy,
    resolveReplayConfig,
    normalizeReplayConfig,
} from './replay/config.js';
export {
    DATA_ELASTIC_REPLAY_BLOCK,
    DATA_ELASTIC_REPLAY_IGNORE,
    DATA_ELASTIC_REPLAY_MASK,
    resolveRrwebRecordOptions,
} from './replay/privacy.js';
export {
    DEFAULT_REPLAY_FORMAT,
    buildReplayEventRecord,
    buildReplayStartRecord,
} from './replay/emit.js';
