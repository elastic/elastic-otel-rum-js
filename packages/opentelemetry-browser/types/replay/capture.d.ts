/**
 * @param {Object} options
 * @param {NormalizedReplayConfig} options.config
 * @param {ReplayRecorderFactory} options.recorderFactory
 * @param {SessionManager} options.sessionManager
 * @param {import('@opentelemetry/api').LoggerProvider} options.loggerProvider
 * @returns {ReplayCapture}
 */
export function createReplayCapture({ config, recorderFactory, sessionManager, loggerProvider, }: {
    config: NormalizedReplayConfig;
    recorderFactory: ReplayRecorderFactory;
    sessionManager: SessionManager;
    loggerProvider: import("@opentelemetry/api").LoggerProvider;
}): ReplayCapture;
export type ReplayRrwebEvent = import("./emit.js").ReplayRrwebEvent;
export type ReplayBuiltLogRecord = import("./emit.js").ReplayBuiltLogRecord;
export type NormalizedReplayConfig = import("./types.js").NormalizedReplayConfig;
export type SessionManager = import("../session/manager.js").SessionManager;
export type ReplayRecorder = {
    start: (onEvent: (event: ReplayRrwebEvent) => void) => void;
    stop: () => void;
};
export type RrwebRecordOptions = import("./types.js").RrwebRecordOptions;
export type ReplayRecorderFactory = (recordOptions: RrwebRecordOptions) => ReplayRecorder;
export type ReplayCapture = {
    start: () => void;
    stop: () => Promise<void>;
};
