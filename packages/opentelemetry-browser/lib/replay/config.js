/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

/** @typedef {import('./types.js').ReplayConfig} ReplayConfig */
/** @typedef {import('./types.js').ReplayPrivacyConfig} ReplayPrivacyConfig */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('./types.js').NormalizedReplayPrivacy} NormalizedReplayPrivacy */

export const DEFAULT_REPLAY_SAMPLE_RATE = 0;
export const DEFAULT_REPLAY_ERROR_SAMPLE_RATE = 0;

const REPLAY_SAMPLE_RATE_NOT_APPLIED_MSG =
    '"replay.sampleRate" is not applied yet; replay follows session sampling only.';
const REPLAY_ERROR_SAMPLE_RATE_NOT_APPLIED_MSG =
    '"replay.errorSampleRate" is not applied yet; replay follows session sampling only.';

export const REPLAY_REQUIRES_BUNDLE_MSG =
    'Session replay is enabled but the replay bundle is not loaded; replay recording has been disabled. Import startBrowserSdk from "@elastic/opentelemetry-browser/replay" or use the replay IIFE.';

/** @returns {NormalizedReplayPrivacy} */
export function defaultReplayPrivacy() {
    return {
        maskAllInputs: true,
        maskTextSelector: undefined,
        blockSelector: undefined,
        blockClass: undefined,
        ignoreClass: undefined,
        maskInputOptions: undefined,
    };
}

/** @returns {NormalizedReplayConfig} */
function defaultReplayConfig() {
    return {
        enabled: false,
        sampleRate: DEFAULT_REPLAY_SAMPLE_RATE,
        errorSampleRate: DEFAULT_REPLAY_ERROR_SAMPLE_RATE,
        privacy: defaultReplayPrivacy(),
        exportsWithoutSession: false,
    };
}

/**
 * @param {unknown} config
 * @returns {NormalizedReplayConfig}
 */
export function normalizeReplayConfig(config) {
    if (config === undefined || config === null) {
        return defaultReplayConfig();
    }
    if (typeof config !== 'object') {
        diag.warn('Invalid "replay" configuration. Using the defaults.');
        return defaultReplayConfig();
    }
    /** @type {ReplayConfig} */
    const replay = config;
    if (Object.hasOwn(replay, 'sampleRate')) {
        diag.warn(REPLAY_SAMPLE_RATE_NOT_APPLIED_MSG);
    }
    if (Object.hasOwn(replay, 'errorSampleRate')) {
        diag.warn(REPLAY_ERROR_SAMPLE_RATE_NOT_APPLIED_MSG);
    }
    return {
        enabled: resolveEnabled(replay.enabled),
        sampleRate: resolveRatio(
            'replay.sampleRate',
            replay.sampleRate,
            DEFAULT_REPLAY_SAMPLE_RATE
        ),
        errorSampleRate: resolveRatio(
            'replay.errorSampleRate',
            replay.errorSampleRate,
            DEFAULT_REPLAY_ERROR_SAMPLE_RATE
        ),
        privacy: normalizeReplayPrivacy(replay.privacy),
        exportsWithoutSession: false,
    };
}

/**
 * @param {unknown} enabled
 * @returns {boolean}
 */
function resolveEnabled(enabled) {
    if (enabled === undefined) {
        return false;
    }
    if (typeof enabled !== 'boolean') {
        diag.warn(
            `Invalid "replay.enabled" value: ${String(enabled)}. Replay is disabled.`
        );
        return false;
    }
    return enabled;
}

/**
 * @param {string} name
 * @param {unknown} value
 * @param {number} defaultValue
 * @returns {number}
 */
function resolveRatio(name, value, defaultValue) {
    if (value === undefined) {
        return defaultValue;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        diag.warn(
            `Invalid "${name}" value: ${String(value)}. Using ${defaultValue}.`
        );
        return defaultValue;
    }
    let ratio = value;
    if (ratio < 0 || ratio > 1) {
        const clamped = Math.min(Math.max(ratio, 0), 1);
        diag.warn(`"${name}" must be between 0 and 1. Using ${clamped}.`);
        ratio = clamped;
    }
    return Math.round(ratio * 10000) / 10000;
}

/**
 * @param {unknown} privacy
 * @returns {NormalizedReplayPrivacy}
 */
function normalizeReplayPrivacy(privacy) {
    const defaults = defaultReplayPrivacy();
    if (privacy === undefined) {
        return defaults;
    }
    if (typeof privacy !== 'object' || privacy === null) {
        diag.warn(
            'Invalid "replay.privacy" configuration. Using privacy defaults.'
        );
        return defaults;
    }
    /** @type {ReplayPrivacyConfig} */
    const input = privacy;
    return {
        maskAllInputs: resolveBoolean(
            'replay.privacy.maskAllInputs',
            input.maskAllInputs,
            defaults.maskAllInputs
        ),
        maskTextSelector: resolveSelectorList(
            'replay.privacy.maskTextSelector',
            input.maskTextSelector
        ),
        blockSelector: resolveSelectorList(
            'replay.privacy.blockSelector',
            input.blockSelector
        ),
        blockClass: resolveOptionalString(
            'replay.privacy.blockClass',
            input.blockClass
        ),
        ignoreClass: resolveOptionalString(
            'replay.privacy.ignoreClass',
            input.ignoreClass
        ),
        maskInputOptions: resolveMaskInputOptions(input.maskInputOptions),
    };
}

/**
 * @param {string} name
 * @param {unknown} value
 * @param {boolean} defaultValue
 * @returns {boolean}
 */
function resolveBoolean(name, value, defaultValue) {
    if (value === undefined) {
        return defaultValue;
    }
    if (typeof value !== 'boolean') {
        diag.warn(
            `Invalid "${name}" value: ${String(value)}. Using ${defaultValue}.`
        );
        return defaultValue;
    }
    return value;
}

/**
 * @param {string} name
 * @param {unknown} value
 * @returns {string | undefined}
 */
function resolveOptionalString(name, value) {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'string' || value.length === 0) {
        diag.warn(`Invalid "${name}" value. Ignoring it.`);
        return undefined;
    }
    return value;
}

/**
 * @param {string} name
 * @param {unknown} value
 * @returns {string[] | undefined}
 */
function resolveSelectorList(name, value) {
    if (value === undefined) {
        return undefined;
    }
    /** @type {unknown[]} */
    let items;
    if (typeof value === 'string') {
        if (value.length === 0) {
            diag.warn(`Invalid "${name}" value. Ignoring it.`);
            return undefined;
        }
        items = [value];
    } else if (Array.isArray(value)) {
        items = value;
    } else {
        diag.warn(`Invalid "${name}" value. Ignoring it.`);
        return undefined;
    }
    /** @type {string[]} */
    const selectors = [];
    for (const item of items) {
        if (typeof item !== 'string' || item.length === 0) {
            diag.warn(`Invalid entry in "${name}". Ignoring it.`);
            continue;
        }
        selectors.push(item);
    }
    return selectors.length > 0 ? selectors : undefined;
}

/**
 * @param {unknown} value
 * @returns {import('./types.js').ReplayMaskInputOptions | undefined}
 */
function resolveMaskInputOptions(value) {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        diag.warn('Invalid "replay.privacy.maskInputOptions". Ignoring it.');
        return undefined;
    }
    return /** @type {import('./types.js').ReplayMaskInputOptions} */ ({
        ...value,
    });
}

/**
 * @param {unknown} replay
 * @returns {boolean}
 */
function isReplayExplicitlyEnabled(replay) {
    return (
        typeof replay === 'object' &&
        replay !== null &&
        /** @type {{ enabled?: unknown }} */ (replay).enabled === true
    );
}

/**
 * Whether the logs SDK should register the replay export route.
 *
 * @param {unknown} replay SDK `replay` configuration (may be unnormalized on the default entry)
 * @param {boolean} hasReplayFeature `replay` SdkFeature is in the composed SDK
 * @returns {boolean}
 */
export function shouldEnableReplayLogsPipeline(replay, hasReplayFeature) {
    if (!isReplayExplicitlyEnabled(replay)) {
        return false;
    }
    if (!hasReplayFeature) {
        diag.warn(REPLAY_REQUIRES_BUNDLE_MSG);
        return false;
    }
    return typeof globalThis.window !== 'undefined';
}

/**
 * Normalizes replay configuration for the replay feature.
 *
 * @param {unknown} replay
 * @returns {NormalizedReplayConfig}
 */
export function resolveReplayConfig(replay) {
    return normalizeReplayConfig(replay);
}
