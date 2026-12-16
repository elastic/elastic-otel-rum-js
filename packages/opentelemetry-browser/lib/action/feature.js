/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./api.js').ActionApi} ActionApi */

import {EDOT_VERSION} from '../version.js';
import {NOOP_ACTION_API, createActionApi} from './api.js';

export {NOOP_ACTION_API};

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/**
 * @returns {import('../sdk/feature.js').SdkFeature<ActionApi>}
 */
export function createActionFeature() {
    /** @type {import('@opentelemetry/api').Logger | undefined} */
    let resolvedLogger;

    return {
        name: 'action',
        api: createActionApi(() => resolvedLogger),
        components: {},
        start(deps) {
            resolvedLogger = deps.loggerProvider.getLogger(
                EDOT_SCOPE_NAME,
                EDOT_VERSION
            );
        },
        shutdown() {
            resolvedLogger = undefined;
        },
    };
}
