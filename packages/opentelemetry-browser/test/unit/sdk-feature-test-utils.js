/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {logs} from '@opentelemetry/api';

/**
 * @param {{ loggerProvider?: import('@opentelemetry/api').LoggerProvider }} [overrides]
 * @returns {import('../../lib/sdk/feature.js').SdkFeatureStartDeps}
 */
export function mockFeatureStartDeps(overrides = {}) {
    return {
        loggerProvider: overrides.loggerProvider ?? logs.getLoggerProvider(),
    };
}
