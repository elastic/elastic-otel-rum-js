/** @returns {NormalizedReplayPrivacy} */
export function defaultReplayPrivacy(): NormalizedReplayPrivacy;
/**
 * @param {unknown} config
 * @returns {NormalizedReplayConfig}
 */
export function normalizeReplayConfig(config: unknown): NormalizedReplayConfig;
/**
 * Normalizes replay config and applies core-entry policy when no recorder is injected.
 *
 * @param {unknown} replay
 * @param {unknown} recorderFactory
 * @returns {NormalizedReplayConfig}
 */
export function resolveReplayConfig(replay: unknown, recorderFactory: unknown): NormalizedReplayConfig;
/** @typedef {import('./types.js').ReplayConfig} ReplayConfig */
/** @typedef {import('./types.js').ReplayPrivacyConfig} ReplayPrivacyConfig */
/** @typedef {import('./types.js').NormalizedReplayConfig} NormalizedReplayConfig */
/** @typedef {import('./types.js').NormalizedReplayPrivacy} NormalizedReplayPrivacy */
export const DEFAULT_REPLAY_SAMPLE_RATE: 0;
export const DEFAULT_REPLAY_ERROR_SAMPLE_RATE: 0;
export const REPLAY_REQUIRES_BUNDLE_MSG: "Session replay is enabled but the replay bundle is not loaded; replay recording has been disabled. Use the replay npm export or replay IIFE to enable recording.";
export type ReplayConfig = import("./types.js").ReplayConfig;
export type ReplayPrivacyConfig = import("./types.js").ReplayPrivacyConfig;
export type NormalizedReplayConfig = import("./types.js").NormalizedReplayConfig;
export type NormalizedReplayPrivacy = import("./types.js").NormalizedReplayPrivacy;
