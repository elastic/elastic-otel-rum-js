/** @typedef {import('./types.js').RrwebRecordOptions} RrwebRecordOptions */
/**
 * Maps normalized privacy settings to rrweb `record()` options.
 *
 * @param {NormalizedReplayPrivacy} privacy
 * @returns {RrwebRecordOptions}
 */
export function resolveRrwebRecordOptions(privacy: NormalizedReplayPrivacy): RrwebRecordOptions;
/** @typedef {import('./types.js').NormalizedReplayPrivacy} NormalizedReplayPrivacy */
export const DATA_ELASTIC_REPLAY_MASK: "[data-elastic-replay=\"mask\"]";
export const DATA_ELASTIC_REPLAY_BLOCK: "[data-elastic-replay=\"block\"]";
export const DATA_ELASTIC_REPLAY_IGNORE: "[data-elastic-replay=\"ignore\"]";
export type RrwebRecordOptions = import("./types.js").RrwebRecordOptions;
export type NormalizedReplayPrivacy = import("./types.js").NormalizedReplayPrivacy;
