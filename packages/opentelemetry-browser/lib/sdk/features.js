/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {createSessionFeature} from '../session.js';

/** @typedef {import('@opentelemetry/sdk-trace').Sampler} Sampler */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */

/**
 * @typedef {Object} SdkFeatures
 * @property {ReturnType<typeof createSessionFeature>} session
 * @property {() => void} shutdown
 */

/**
 * @returns {SdkFeatures}
 */
export function createSdkFeatures() {
    const session = createSessionFeature();

    return {
        session,
        shutdown() {
            session.shutdown();
        },
    };
}
