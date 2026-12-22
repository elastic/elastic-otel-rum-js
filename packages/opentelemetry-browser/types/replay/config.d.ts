/** @returns {NormalizedReplayPrivacy} */
export function defaultReplayPrivacy(): NormalizedReplayPrivacy;
/**
 * @param {unknown} config
 * @returns {NormalizedReplayConfig}
 */
export function normalizeReplayConfig(config: unknown): NormalizedReplayConfig;
/**
 * Whether the logs SDK should register the replay export route.
 *
 * @param {unknown} replay SDK `replay` configuration (may be unnormalized on the default entry)
 * @param {boolean} hasReplayFeature `replay` SdkFeature is in the composed SDK
 * @returns {boolean}
 */
export function shouldEnableReplayLogsPipeline(replay: unknown, hasReplayFeature: boolean): boolean;
/**
 * Normalizes replay configuration for the replay feature.
 *
 * @param {unknown} replay
 * @returns {NormalizedReplayConfig}
 */
export function resolveReplayConfig(replay: unknown): NormalizedReplayConfig;
/** @typedef {import('./types.js').ReplayConfig} ReplayConfig */
/** @typedef {import('./types.js').ReplayPrivacyConfig} ReplayPrivacyConfig */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('./types.js').NormalizedReplayPrivacy} NormalizedReplayPrivacy */
export const DEFAULT_REPLAY_SAMPLE_RATE: 0;
export const DEFAULT_REPLAY_ERROR_SAMPLE_RATE: 0;
export const REPLAY_REQUIRES_BUNDLE_MSG: "Session replay is enabled but the replay bundle is not loaded; replay recording has been disabled. Import startBrowserSdk from \"@elastic/opentelemetry-browser/replay\" or use the replay IIFE.";
export type ReplayConfig = import("./types.js").ReplayConfig;
export type ReplayPrivacyConfig = import("./types.js").ReplayPrivacyConfig;
export type NormalizedReplayConfig = import("./types.js").NormalizedReplayConfig;
export type NormalizedReplayPrivacy = import("./types.js").NormalizedReplayPrivacy;
