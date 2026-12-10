/**
 * @typedef {Object} UserIdentity
 * @property {string} id
 * @property {string} [email]
 * @property {string} [name]
 * @property {string} [account]
 * @property {Record<string, string | number | boolean>} [attributes] Custom
 *  attributes, added with the `elastic.user.attributes.` prefix.
 */
/** Custom attributes beyond this count are ignored */
export const MAX_USER_ATTRIBUTES: 20;
/** Longer string values are truncated, `id` excepted */
export const MAX_USER_VALUE_LENGTH: 256;
/**
 * Holds the identity of the current end-user. It is applied to spans and log
 * records by the processors below, so it can change at any time (for example
 * on login or logout), unlike resource attributes.
 */
export class UserManager {
    /** @type {import('@opentelemetry/api').Attributes} */
    _attributes: import("@opentelemetry/api").Attributes;
    /**
     * Replaces the current identity. Requires a non-empty `id`. Invalid
     * optional fields, invalid custom attributes and custom attributes beyond
     * {@link MAX_USER_ATTRIBUTES} are ignored with a warning. Strings other
     * than `id` are truncated to {@link MAX_USER_VALUE_LENGTH} characters.
     * @param {UserIdentity} user
     */
    setUser(user: UserIdentity): void;
    /** Removes the identity set with {@link UserManager.setUser}. */
    clearUser(): void;
    /** @returns {import('@opentelemetry/api').Attributes} */
    getAttributes(): import("@opentelemetry/api").Attributes;
}
export type UserIdentity = {
    id: string;
    email?: string | undefined;
    name?: string | undefined;
    account?: string | undefined;
    /**
     * Custom
     * attributes, added with the `elastic.user.attributes.` prefix.
     */
    attributes?: Record<string, string | number | boolean> | undefined;
};
