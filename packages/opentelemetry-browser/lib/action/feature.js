/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./api.js').ActionApi} ActionApi */

import {logs} from '@opentelemetry/api';

import {EDOT_VERSION} from '../version.js';
import {NOOP_ACTION_API, createActionApi} from './api.js';

export {NOOP_ACTION_API};

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

/**
 * @returns {import('../sdk/feature.js').SdkFeature<ActionApi>}
 */
export function createActionFeature() {
    /** @type {() => import('@opentelemetry/api').Logger | undefined} */
    let resolveLogger = () => logs.getLogger(EDOT_SCOPE_NAME, EDOT_VERSION);

    return {
        name: 'action',
        api: createActionApi(() => resolveLogger()),
        components: {},
        start(_deps) {},
        shutdown() {
            resolveLogger = () => undefined;
        },
    };
}
