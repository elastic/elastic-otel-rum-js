/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./manager.js').UserManager} UserManager */
/** @typedef {import('./manager.js').UserIdentity} UserIdentity */

/**
 * @typedef {Object} UserApi
 * @property {(user: UserIdentity) => void} setUser
 * @property {() => void} clearUser
 */

/**
 * @param {() => UserManager | undefined} resolveManager
 * @returns {UserApi}
 */
function createUserApi(resolveManager) {
    return {
        setUser(user) {
            resolveManager()?.setUser(user);
        },
        clearUser() {
            resolveManager()?.clearUser();
        },
    };
}

/** @type {UserApi} */
export const NOOP_USER_API = createUserApi(() => undefined);

export {createUserApi};
