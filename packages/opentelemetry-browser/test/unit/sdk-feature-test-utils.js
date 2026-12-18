/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {logs} from '@opentelemetry/api';

import {createSdkFeatureRuntime} from '../../lib/sdk/runtime.js';

/**
 * @param {{ loggerProvider?: import('@opentelemetry/api').LoggerProvider }} [overrides]
 * @returns {import('../../lib/sdk/feature.js').SdkFeatureStartDeps}
 */
/**
 * @returns {import('../../lib/sdk/runtime.js').SdkFeatureRuntime}
 */
export function mockFeatureRuntime() {
    return createSdkFeatureRuntime();
}

export function mockFeatureStartDeps(overrides = {}) {
    return {
        loggerProvider: overrides.loggerProvider ?? logs.getLoggerProvider(),
    };
}
