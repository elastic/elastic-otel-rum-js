/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
    ATTR_BROWSER_SCREEN_WIDTH,
    ATTR_BROWSER_SCREEN_HEIGHT,
    ATTR_BROWSER_VIEWPORT_WIDTH,
    ATTR_BROWSER_VIEWPORT_HEIGHT,
} from '../semconv.js';

/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {{setAttribute(key: string, value: number): unknown}} AttributeTarget */

/**
 * @param {unknown} value
 * @returns {value is number}
 */
function isDimension(value) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/**
 * Sets the current screen and layout viewport dimensions on a span or log
 * record. Missing, non-finite and non-positive values are omitted.
 * @param {AttributeTarget} target
 */
function addDimensions(target) {
    if (typeof window === 'undefined') {
        return;
    }

    if (window.screen) {
        const {width, height} = window.screen;
        if (isDimension(width)) {
            target.setAttribute(ATTR_BROWSER_SCREEN_WIDTH, width);
        }
        if (isDimension(height)) {
            target.setAttribute(ATTR_BROWSER_SCREEN_HEIGHT, height);
        }
    }

    const {innerWidth, innerHeight} = window;
    if (isDimension(innerWidth)) {
        target.setAttribute(ATTR_BROWSER_VIEWPORT_WIDTH, innerWidth);
    }
    if (isDimension(innerHeight)) {
        target.setAttribute(ATTR_BROWSER_VIEWPORT_HEIGHT, innerHeight);
    }
}

/**
 * Adds the current screen and layout viewport to every span when it starts.
 * Must be registered before exporting processors since spans become read-only
 * once they end.
 * @implements {SpanProcessor}
 */
export class BrowserDimensionsSpanProcessor {
    /** @type {string} */
    name = 'BrowserDimensionsSpanProcessor';

    /** @param {AttributeTarget} span */
    onStart(span) {
        addDimensions(span);
    }

    onEnd() {}

    forceFlush() {
        return Promise.resolve();
    }

    shutdown() {
        return Promise.resolve();
    }
}

/**
 * Adds the current screen and layout viewport to every log record when it is
 * emitted, before it is buffered for export.
 * @implements {LogRecordProcessor}
 */
export class BrowserDimensionsLogRecordProcessor {
    /** @type {string} */
    name = 'BrowserDimensionsLogRecordProcessor';

    /** @param {AttributeTarget} logRecord */
    onEmit(logRecord) {
        addDimensions(logRecord);
    }

    forceFlush() {
        return Promise.resolve();
    }

    shutdown() {
        return Promise.resolve();
    }
}
