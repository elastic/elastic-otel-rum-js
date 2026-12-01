/**
 * @param {Object} options
 * @param {import('@opentelemetry/api').Logger} options.logger
 * @param {NormalizedReplayConfig} options.config
 * @param {ReplayRecorderFactory} options.recorderFactory
 * @returns {ReplayCapture}
 */
export function createReplayCapture({ logger, config, recorderFactory }: {
    logger: import("@opentelemetry/api").Logger;
    config: NormalizedReplayConfig;
    recorderFactory: ReplayRecorderFactory;
}): ReplayCapture;
export type ReplayRrwebEvent = import("./emit.js").ReplayRrwebEvent;
export type ReplayBuiltLogRecord = import("./emit.js").ReplayBuiltLogRecord;
export type NormalizedReplayConfig = import("./types.js").NormalizedReplayConfig;
export type ReplayRecorder = {
    start: (onEvent: (event: ReplayRrwebEvent) => void) => void;
    stop: () => void;
};
export type ReplayRecorderFactory = (recordOptions: ReturnType<typeof resolveRrwebRecordOptions>) => ReplayRecorder;
export type ReplayCapture = {
    start: () => void;
    stop: () => void;
};
import { resolveRrwebRecordOptions } from './privacy.js';
