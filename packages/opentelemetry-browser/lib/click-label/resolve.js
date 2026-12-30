/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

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

export const EXPLICIT_NAME_ATTRIBUTE = 'data-otel-action';

/** Cap for a name chosen by the developer with `data-otel-action`. */
export const MAX_EXPLICIT_NAME_LENGTH = 128;

/** Cap for a label taken from the element. */
export const MAX_LABEL_LENGTH = 64;

const ELLIPSIS = '\u2026';

// Text of any other element varies per user and can hold personal data.
const INTERACTIVE_SELECTOR = [
    'a[href]',
    'button',
    'input[type="button"]',
    'input[type="submit"]',
    '[role="button"]',
    '[role="link"]',
    '[role="menuitem"]',
    '[role="tab"]',
].join(',');

// What a user types into, or picks from, is never a label.
const FIELD_SELECTOR = [
    'input:not([type="button"], [type="submit"], [type="reset"], [type="image"])',
    'textarea',
    'select',
    '[contenteditable]:not([contenteditable="false"])',
].join(',');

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
export function resolveClickName(target, options) {
    const interactive = target.closest(INTERACTIVE_SELECTOR);

    const explicit = explicitName(target) ?? explicitName(interactive);
    if (explicit !== undefined) {
        return {name: explicit, source: 'attribute'};
    }
    if (options.mode !== 'auto' || !interactive) {
        return undefined;
    }
    if (
        target.closest(FIELD_SELECTOR) ||
        isMasked(target, options) ||
        holdsSensitiveContent(interactive, options)
    ) {
        return undefined;
    }

    const ariaLabel = bounded(interactive.getAttribute('aria-label'));
    if (ariaLabel !== undefined) {
        return {name: ariaLabel, source: 'label'};
    }

    const text = elementText(interactive);
    if (text !== undefined) {
        return {name: text, source: 'text'};
    }

    const title = bounded(interactive.getAttribute('title'));
    if (title !== undefined) {
        return {name: title, source: 'label'};
    }
    return undefined;
}

/**
 * @param {Element | null} element
 * @returns {string | undefined}
 */
function explicitName(element) {
    const value = element?.getAttribute(EXPLICIT_NAME_ATTRIBUTE)?.trim();
    return value ? value.slice(0, MAX_EXPLICIT_NAME_LENGTH) : undefined;
}

/**
 * @param {Element} target
 * @param {ResolveClickNameOptions} options
 */
function isMasked(target, options) {
    return Boolean(
        options.maskedSelector && target.closest(options.maskedSelector)
    );
}

/**
 * Whether an interactive element contains a form field or a masked part. No
 * label of the element is used then, as `aria-label` and `title` can repeat
 * what that part holds.
 * @param {Element} interactive
 * @param {ResolveClickNameOptions} options
 */
function holdsSensitiveContent(interactive, options) {
    return Boolean(
        interactive.querySelector(FIELD_SELECTOR) ||
        (options.maskedSelector &&
            interactive.querySelector(options.maskedSelector))
    );
}

/**
 * Text of an interactive element.
 * @param {Element} interactive
 * @returns {string | undefined}
 */
function elementText(interactive) {
    if (interactive.localName === 'input') {
        return bounded(interactive.getAttribute('value'));
    }
    // `innerText` skips what the page hides; SVG elements only have `textContent`
    return bounded(
        'innerText' in interactive && typeof interactive.innerText === 'string'
            ? interactive.innerText
            : interactive.textContent
    );
}

/**
 * Collapses whitespace and cuts the label to {@link MAX_LABEL_LENGTH}.
 * @param {string | null | undefined} value
 * @returns {string | undefined}
 */
function bounded(value) {
    const collapsed = value?.replace(/\s+/g, ' ').trim();
    if (!collapsed) {
        return undefined;
    }
    return collapsed.length > MAX_LABEL_LENGTH
        ? collapsed.slice(0, MAX_LABEL_LENGTH - 1) + ELLIPSIS
        : collapsed;
}
