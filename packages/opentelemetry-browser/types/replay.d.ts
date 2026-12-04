export type ReplayConfig = import("./replay/types.js").ReplayConfig;
export type ReplayPrivacyConfig = import("./replay/types.js").ReplayPrivacyConfig;
export type NormalizedReplayConfig = import("./replay/types.js").NormalizedReplayConfig;
export type NormalizedReplayPrivacy = import("./replay/types.js").NormalizedReplayPrivacy;
export { DEFAULT_REPLAY_ERROR_SAMPLE_RATE, DEFAULT_REPLAY_SAMPLE_RATE, REPLAY_REQUIRES_BUNDLE_MSG, defaultReplayPrivacy, resolveReplayConfig, normalizeReplayConfig } from "./replay/config.js";
export { DATA_ELASTIC_REPLAY_BLOCK, DATA_ELASTIC_REPLAY_IGNORE, DATA_ELASTIC_REPLAY_MASK, resolveRrwebRecordOptions } from "./replay/privacy.js";
export { DEFAULT_REPLAY_FORMAT, buildReplayEventRecord, buildReplayStartRecord } from "./replay/emit.js";
