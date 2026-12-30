/**
 * @typedef {Object} ClickTracker
 * @property {() => void} start
 * @property {() => void} stop
 * @property {(attributes: import('@opentelemetry/api').Attributes) => Element | undefined} targetOf
 *  Returns the element behind a click log record, or undefined when the
 *  record does not belong to the click being dispatched.
 */
/**
 * Remembers the element of the click being dispatched.
 *
 * The `user-action` instrumentation reports a click from a capture listener on
 * `document`, and the log record only carries a CSS selector. A capture
 * listener on `window` runs before it, so the element is known by the time the
 * record is emitted.
 *
 * @returns {ClickTracker}
 */
export function createClickTracker(): ClickTracker;
export type ClickTracker = {
    start: () => void;
    stop: () => void;
    /**
     *  Returns the element behind a click log record, or undefined when the
     *  record does not belong to the click being dispatched.
     */
    targetOf: (attributes: import("@opentelemetry/api").Attributes) => Element | undefined;
};
