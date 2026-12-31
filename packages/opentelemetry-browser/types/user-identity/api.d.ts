/** @type {UserApi} */
export const NOOP_USER_API: UserApi;
export type UserManager = import("./manager.js").UserManager;
export type UserIdentity = import("./manager.js").UserIdentity;
export type CustomAttributes = import("./manager.js").CustomAttributes;
export type UserApi = {
    setUser: (user: UserIdentity) => void;
    clearUser: () => void;
    setAttributes: (attributes: CustomAttributes) => void;
    clearAttributes: () => void;
};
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
export function createUserApi(resolveManager: () => UserManager | undefined): UserApi;
