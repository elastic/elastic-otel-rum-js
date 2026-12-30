/**
 * @param {unknown} value
 * @returns {ClickLabelsMode}
 */
export function normalizeClickLabelsConfig(value: unknown): ClickLabelsMode;
/**
 * How clicks are named:
 * - `auto`: `data-otel-action`, then a label or the text of an interactive
 *   element, then the CSS selector.
 * - `attribute-only`: `data-otel-action`, then the CSS selector.
 * @typedef {'auto' | 'attribute-only'} ClickLabelsMode
 */
/** @type {ClickLabelsMode} */
export const DEFAULT_CLICK_LABELS_MODE: ClickLabelsMode;
/**
 * How clicks are named:
 * - `auto`: `data-otel-action`, then a label or the text of an interactive
 *   element, then the CSS selector.
 * - `attribute-only`: `data-otel-action`, then the CSS selector.
 */
export type ClickLabelsMode = "auto" | "attribute-only";
