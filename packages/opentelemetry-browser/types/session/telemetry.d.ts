/** @typedef {import('./manager.js').SessionManager} SessionManager */
/**
 * Whether traces and logs for the current session context should be exported.
 * @param {SessionManager} manager
 * @returns {boolean}
 */
export function shouldExportSessionTelemetry(manager: SessionManager): boolean;
export type SessionManager = import("./manager.js").SessionManager;
