/**
 * @param {Object} options
 * @param {NormalizedReplayConfig} options.config
 * @param {ReplayRecorderFactory} options.recorderFactory
 * @param {SessionManager} options.sessionManager
 * @param {ReplayLogsSdk} options.replayLogsSdk
 * @returns {ReplayCapture}
 */
export function createReplayCapture({ config, recorderFactory, sessionManager, replayLogsSdk, }: {
    config: NormalizedReplayConfig;
    recorderFactory: ReplayRecorderFactory;
    sessionManager: SessionManager;
    replayLogsSdk: ReplayLogsSdk;
}): ReplayCapture;
export type ReplayRrwebEvent = import("./emit.js").ReplayRrwebEvent;
export type ReplayBuiltLogRecord = import("./emit.js").ReplayBuiltLogRecord;
export type NormalizedReplayConfig = import("./types.js").NormalizedReplayConfig;
export type SessionManager = import("../session/manager.js").SessionManager;
export type ReplayRecorder = {
    start: (onEvent: (event: ReplayRrwebEvent) => void) => void;
    stop: () => void;
};
export type ReplayRecorderFactory = (recordOptions: ReturnType<typeof resolveRrwebRecordOptions>) => ReplayRecorder;
export type ReplayLogsSdk = {
    loggerProvider: {
        getLogger: Function;
    };
    shutdown: () => Promise<void>;
};
export type ReplayCapture = {
    start: () => void;
    stop: () => Promise<void>;
};
import { resolveRrwebRecordOptions } from './privacy.js';
