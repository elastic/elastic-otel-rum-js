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
export function createUserApi(resolveManager: () => UserManager | undefined): UserApi;
export type UserManager = import("./manager.js").UserManager;
export type UserIdentity = import("./manager.js").UserIdentity;
export type UserApi = {
    setUser: (user: UserIdentity) => void;
    clearUser: () => void;
};
