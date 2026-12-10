/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./manager.js').SessionManager} SessionManager */

/**
 * Whether traces and logs for the current session context should be exported.
 * @param {SessionManager} manager
 * @returns {boolean}
 */
export function shouldExportSessionTelemetry(manager) {
    const session = manager.getSession();
    return session ? session.sampled : manager.exportsWithoutSession();
}
