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
 * Public user identity API. A no-op when no manager is available so callers
 * don't need to check.
 * @param {() => UserManager | undefined} resolveManager
 * @returns {UserApi}
 */
export function createUserApi(resolveManager) {
    return {
        setUser(user) {
            resolveManager()?.setUser(user);
        },
        clearUser() {
            resolveManager()?.clearUser();
        },
    };
}
