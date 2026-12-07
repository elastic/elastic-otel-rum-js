/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./manager.js').SessionManager} SessionManager */

/**
 * Patches `loggerProvider.getLogger` so returned loggers honor session sampling.
 *
 * @param {{ getLogger: Function }} loggerProvider
 * @param {SessionManager} sessionManager
 */
export function patchLoggerProviderForSessionSampling(
    loggerProvider,
    sessionManager
) {
    const loggers = new WeakSet();
    const loggerFn = loggerProvider.getLogger;
    loggerProvider.getLogger = function (
        /** @type {string} */ name,
        /** @type {string | undefined} */ version,
        /** @type {Record<string, unknown> | undefined} */ options
    ) {
        const logger = loggerFn.call(this, name, version, options);
        if (loggers.has(logger)) {
            return logger;
        }

        logger.enabled = function () {
            const session = sessionManager.getSession();
            return session
                ? session.sampled
                : sessionManager.exportsWithoutSession();
        };
        loggers.add(logger);
        return logger;
    };
}
