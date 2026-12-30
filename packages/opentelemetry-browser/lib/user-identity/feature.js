/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./api.js').UserApi} UserApi */
/** @typedef {import('../sdk/feature.js').SdkComponents} SdkComponents */

import {NOOP_USER_API} from './api.js';
import {createUserApi} from './api.js';
import {getStorage} from '../session/storage.js';
import {UserManager} from './manager.js';
import {ContextStore} from './persistence.js';

export {NOOP_USER_API};
import {UserLogRecordProcessor, UserSpanProcessor} from './processors.js';

/** @type {import('../sdk/feature.js').SdkFeatureModule<UserApi>} */
export const userIdentityFeature = {
    /** @param {import('../sdk/feature.js').BrowserSdkConfigRecord} config */
    normalizeConfig(config) {
        return {...config};
    },
    create(_config, runtime) {
        const storage = getStorage('localStorage');
        /** @type {UserManager | undefined} */
        let userManager = new UserManager({
            store: storage && new ContextStore(storage),
        });
        const manager = userManager;
        // The session feature starts after this one, so subscribing here
        // catches the start of the session of the page.
        const unsubscribers = [
            runtime.bus.subscribe('session:start', (current) =>
                manager.startSession(current.id)
            ),
            runtime.bus.subscribe('session:end', () => manager.endSession()),
        ];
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
                unsubscribers.forEach((unsubscribe) => unsubscribe());
                userManager?.dispose();
                userManager = undefined;
            },
        };
    },
};
