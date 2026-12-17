/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Per input-type masking flags for rrweb `maskInputOptions`. Mirrors
 * rrweb-snapshot without a package type dependency in published `.d.ts` files.
 *
 * @typedef {Partial<Record<
 *   | 'color'
 *   | 'date'
 *   | 'datetime-local'
 *   | 'email'
 *   | 'month'
 *   | 'number'
 *   | 'range'
 *   | 'search'
 *   | 'tel'
 *   | 'text'
 *   | 'time'
 *   | 'url'
 *   | 'week'
 *   | 'textarea'
 *   | 'select'
 *   | 'password'
 *   | 'hidden',
 *   boolean
 * >>} ReplayMaskInputOptions
 */

/**
 * Options object passed to rrweb `record()`. Kept as a local typedef so core
 * package types do not depend on `rrweb` or `@rrweb/types`.
 *
 * @typedef {Record<string, unknown>} RrwebRecordOptions
 */

/**
 * @typedef {Object} ReplayPrivacyConfig
 * @property {boolean} [maskAllInputs]
 * @property {string | string[]} [maskTextSelector]
 * @property {string | string[]} [blockSelector]
 * @property {string} [blockClass]
 * @property {string} [ignoreClass]
 * @property {ReplayMaskInputOptions} [maskInputOptions]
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
 * @property {string[] | undefined} maskTextSelector
 * @property {string[] | undefined} blockSelector
 * @property {string | undefined} blockClass
 * @property {string | undefined} ignoreClass
 * @property {ReplayMaskInputOptions | undefined} maskInputOptions
 */

/**
 * @typedef {Object} NormalizedReplayConfig
 * @property {boolean} enabled
 * @property {number} sampleRate
 * @property {number} errorSampleRate
 * @property {NormalizedReplayPrivacy} privacy
 * @property {boolean} exportsWithoutSession from `session.sampleRate` at SDK init
 */

export {};
