export const CONTEXT_STORAGE_KEY: "elastic_otel_browser.context";
/**
 * Keeps the identity and the custom attributes of a session across page
 * loads. The record is bound to the session id, so it is ignored once the
 * session it belongs to is over.
 */
export class ContextStore {
    /** @param {Storage} storage */
    constructor(storage: Storage);
    _storage: Storage;
    /**
     * @param {string} sessionId
     * @returns {PersistedContext | undefined} `undefined` when nothing usable
     *  is stored for that session
     */
    load(sessionId: string): PersistedContext | undefined;
    /**
     * @param {string} sessionId
     * @param {PersistedContext} context
     */
    save(sessionId: string, context: PersistedContext): void;
    remove(): void;
}
/**
 * Identity and custom attributes as stamped on telemetry (OTLP keys).
 */
export type PersistedContext = {
    user: import("@opentelemetry/api").Attributes;
    attributes: import("@opentelemetry/api").Attributes;
};
