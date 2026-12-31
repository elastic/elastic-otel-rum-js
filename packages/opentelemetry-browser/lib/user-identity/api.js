/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./manager.js').UserManager} UserManager */
/** @typedef {import('./manager.js').UserIdentity} UserIdentity */
/** @typedef {import('./manager.js').CustomAttributes} CustomAttributes */

/**
 * @typedef {Object} UserApi
 * @property {(user: UserIdentity) => void} setUser
 * @property {() => void} clearUser
 * @property {(attributes: CustomAttributes) => void} setAttributes
 * @property {() => void} clearAttributes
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
        setAttributes(attributes) {
            resolveManager()?.setAttributes(attributes);
        },
        clearAttributes() {
            resolveManager()?.clearAttributes();
        },
    };
}

/** @type {UserApi} */
export const NOOP_USER_API = createUserApi(() => undefined);

export {createUserApi};
