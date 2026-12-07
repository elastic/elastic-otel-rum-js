/** @typedef {import('./manager.js').SessionManager} SessionManager */
/**
 * Patches `loggerProvider.getLogger` so returned loggers honor session sampling.
 *
 * @param {{ getLogger: Function }} loggerProvider
 * @param {SessionManager} sessionManager
 */
export function patchLoggerProviderForSessionSampling(loggerProvider: {
    getLogger: Function;
}, sessionManager: SessionManager): void;
export type SessionManager = import("./manager.js").SessionManager;
