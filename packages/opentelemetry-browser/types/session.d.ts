/**
 * @returns {import('./sdk/feature.js').SdkFeature<SessionConfig | undefined, SessionApi>}
 */
export function createSessionFeature(): import("./sdk/feature.js").SdkFeature<SessionConfig | undefined, SessionApi>;
export type SessionConfig = import("./session/config.js").SessionConfig;
export type SessionInfo = import("./session/state.js").SessionInfo;
export type SessionState = import("./session/state.js").SessionState;
export type SessionApi = import("./session/api.js").SessionApi;
export type SessionManagerOptions = import("./session/manager.js").SessionManagerOptions;
export type SamplingResult = import("./session/sampler.js").SamplingResult;
export type SpanProcessor = import("./session/processors.js").SpanProcessor;
export type SessionSpanProcessorOptions = import("./session/processors.js").SessionSpanProcessorOptions;
export type LogRecordProcessor = import("./session/processors.js").LogRecordProcessor;
export type SessionLogRecordProcessorOptions = import("./session/processors.js").SessionLogRecordProcessorOptions;
