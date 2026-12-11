/**
 * @param {Object} options
 * @param {NormalizedReplayConfig} options.config
 * @param {ReplayRecorderFactory} options.recorderFactory
 * @param {SessionManager} options.sessionManager
 * @returns {ReplayCapture}
 */
export function createReplayCapture({ config, recorderFactory, sessionManager, }: {
    config: NormalizedReplayConfig;
    recorderFactory: ReplayRecorderFactory;
    sessionManager: SessionManager;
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
