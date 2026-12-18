/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./api.js').UserApi} UserApi */
/** @typedef {import('../sdk/feature.js').SdkComponents} SdkComponents */

import {NOOP_USER_API} from './api.js';
import {createUserApi} from './api.js';
import {UserManager} from './manager.js';

export {NOOP_USER_API};
import {UserLogRecordProcessor, UserSpanProcessor} from './processors.js';

/** @typedef {Record<string, never>} UserIdentityFeatureConfig */

/**
 * @param {UserIdentityFeatureConfig} _config
 * @returns {import('../sdk/feature.js').SdkFeature<UserApi>}
 */
function createUserIdentityFeatureFromConfig(_config) {
    /** @type {UserManager | undefined} */
    let userManager = new UserManager();
    const manager = userManager;
    const spanProcessor = new UserSpanProcessor({manager});
    const logProcessor = new UserLogRecordProcessor({manager});

    /** @type {SdkComponents} */
    const components = {
        traces: {processors: [spanProcessor]},
        logs: {processors: [logProcessor]},
    };

    return {
        name: 'user-identity',
        api: createUserApi(() => userManager),
        components,
        start(_deps) {},
        shutdown() {
            userManager?.clearUser();
            userManager = undefined;
        },
    };
}

/** @type {import('../sdk/feature.js').SdkFeatureModule<UserApi>} */
export const userIdentityFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {...config};
    },
    create(_config, _runtime) {
        return createUserIdentityFeatureFromConfig({});
    },
};
