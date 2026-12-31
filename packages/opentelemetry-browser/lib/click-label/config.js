/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

/**
 * How clicks are named:
 * - `auto`: `data-otel-action`, then a label or the text of an interactive
 *   element, then the CSS selector.
 * - `attribute-only`: `data-otel-action`, then the CSS selector.
 * @typedef {'auto' | 'attribute-only'} ClickLabelsMode
 */

/** @type {ClickLabelsMode} */
export const DEFAULT_CLICK_LABELS_MODE = 'auto';

/**
 * @param {unknown} value
 * @returns {ClickLabelsMode}
 */
export function normalizeClickLabelsConfig(value) {
    if (value === undefined) {
        return DEFAULT_CLICK_LABELS_MODE;
    }
    if (value === 'auto' || value === 'attribute-only') {
        return value;
    }
    diag.warn(
        `Invalid "clickLabels" configuration: ${String(value)}. Using "${DEFAULT_CLICK_LABELS_MODE}".`
    );
    return DEFAULT_CLICK_LABELS_MODE;
}
