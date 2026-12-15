/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {REPLAY_SCOPE_NAME} from '../semconv.js';

/**
 * @param {import('@opentelemetry/sdk-logs').ReadableLogRecord | import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord
 * @returns {boolean}
 */
export function isReplayLog(logRecord) {
    return logRecord.instrumentationScope.name === REPLAY_SCOPE_NAME;
}
