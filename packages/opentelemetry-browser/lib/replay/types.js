/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @typedef {Object} ReplayPrivacyConfig
 * @property {boolean} [maskAllInputs]
 * @property {string} [maskTextSelector]
 * @property {string} [blockSelector]
 * @property {string} [blockClass]
 * @property {string} [ignoreClass]
 * @property {import('rrweb-snapshot').MaskInputOptions} [maskInputOptions]
 */

/**
 * @typedef {Object} ReplayConfig
 * @property {boolean} [enabled]
 * @property {number} [sampleRate]
 * @property {number} [errorSampleRate]
 * @property {ReplayPrivacyConfig} [privacy]
 */

/**
 * @typedef {Object} NormalizedReplayPrivacy
 * @property {boolean} maskAllInputs
 * @property {string | undefined} maskTextSelector
 * @property {string | undefined} blockSelector
 * @property {string | undefined} blockClass
 * @property {string | undefined} ignoreClass
 * @property {import('rrweb-snapshot').MaskInputOptions | undefined} maskInputOptions
 */

/**
 * @typedef {Object} NormalizedReplayConfig
 * @property {boolean} enabled
 * @property {number} sampleRate
 * @property {number} errorSampleRate
 * @property {NormalizedReplayPrivacy} privacy
 */

export {};
