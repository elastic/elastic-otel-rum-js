/**
 * Resolves a readable name for a clicked element, in this order:
 * `data-otel-action`, `aria-label`, the text of the element, `title`.
 *
 * Only an interactive element, or the closest one around the target, gives a
 * label. Nothing is taken from form fields, and nothing from an element that
 * session replay masks or blocks, since those selectors say what is sensitive.
 * An explicit `data-otel-action` still applies there because the developer
 * wrote it on purpose.
 *
 * @param {Element} target the clicked element
 * @param {ResolveClickNameOptions} options
 * @returns {ClickName | undefined} undefined when the caller should fall back
 *  to the CSS selector
 */
export function resolveClickName(target: Element, options: ResolveClickNameOptions): ClickName | undefined;
/** @typedef {import('./config.js').ClickLabelsMode} ClickLabelsMode */
/** @typedef {'attribute' | 'label' | 'text'} ClickNameSource */
/**
 * @typedef {Object} ClickName
 * @property {string} name
 * @property {ClickNameSource} source
 */
/**
 * @typedef {Object} ResolveClickNameOptions
 * @property {ClickLabelsMode} mode
 * @property {string} [maskedSelector] Elements matching it, or inside it,
 *  never give a label.
 */
export const EXPLICIT_NAME_ATTRIBUTE: "data-otel-action";
/** Cap for a name chosen by the developer with `data-otel-action`. */
export const MAX_EXPLICIT_NAME_LENGTH: 128;
/** Cap for a label taken from the element. */
export const MAX_LABEL_LENGTH: 64;
export type ClickLabelsMode = import("./config.js").ClickLabelsMode;
export type ClickNameSource = "attribute" | "label" | "text";
export type ClickName = {
    name: string;
    source: ClickNameSource;
};
export type ResolveClickNameOptions = {
    mode: ClickLabelsMode;
    /**
     * Elements matching it, or inside it,
     * never give a label.
     */
    maskedSelector?: string | undefined;
};
