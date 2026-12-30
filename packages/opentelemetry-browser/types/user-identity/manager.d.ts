/**
 * Holds the identity of the current end-user and the custom attributes of the
 * application. They are applied to spans and log records by the processors
 * below, so they can change at any time (for example on login or logout),
 * unlike resource attributes.
 */
export class UserManager {
    /** @param {UserManagerOptions} [options] */
    constructor(options?: UserManagerOptions);
    _store: import("./persistence.js").ContextStore | undefined;
    /** @type {string | undefined} */
    _sessionId: string | undefined;
    /** @type {import('@opentelemetry/api').Attributes} */
    _user: import("@opentelemetry/api").Attributes;
    /** @type {import('@opentelemetry/api').Attributes} */
    _custom: import("@opentelemetry/api").Attributes;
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
    /**
     * Replaces the current custom attributes, which are not tied to a user.
     * Invalid entries and entries beyond {@link MAX_USER_ATTRIBUTES} are
     * ignored with a warning, as for the custom attributes of `setUser`.
     * @param {CustomAttributes} attributes
     */
    setAttributes(attributes: CustomAttributes): void;
    /** Removes the attributes set with {@link UserManager.setAttributes}. */
    clearAttributes(): void;
    /** @returns {import('@opentelemetry/api').Attributes} */
    getAttributes(): import("@opentelemetry/api").Attributes;
    /**
     * Binds the state to a session. State persisted for that same session is
     * restored, unless the application already set some on this page. Anything
     * else in storage belongs to another session and is dropped.
     * @param {string} sessionId
     */
    startSession(sessionId: string): void;
    /**
     * Drops the persisted state, which must not outlive its session. The
     * state in memory is kept, as `endSession` does not clear it.
     */
    endSession(): void;
    /**
     * Clears the state in memory for good. What is persisted is left for the
     * session, which outlives this manager.
     */
    dispose(): void;
    _isEmpty(): boolean;
    _update(): void;
    _refresh(): void;
    _persist(): void;
}
export type ContextStore = import("./persistence.js").ContextStore;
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
/**
 * Added
 *  with the `elastic.attributes.` prefix.
 */
export type CustomAttributes = Record<string, string | number | boolean>;
export type UserManagerOptions = {
    /**
     * keeps the state across page loads when
     * the session is known
     */
    store?: import("./persistence.js").ContextStore | undefined;
};
import { MAX_USER_ATTRIBUTES } from './attributes.js';
import { MAX_USER_VALUE_LENGTH } from './attributes.js';
export { MAX_USER_ATTRIBUTES, MAX_USER_VALUE_LENGTH };
