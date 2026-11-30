/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
    ATTR_BROWSER_SCREEN_WIDTH,
    ATTR_BROWSER_SCREEN_HEIGHT,
    ATTR_BROWSER_VIEWPORT_WIDTH,
    ATTR_BROWSER_VIEWPORT_HEIGHT,
} from './semconv.js';

/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */

/**
 * Adds the current screen and layout viewport to page-load and SPA navigation records
 * when they are emitted, before they are buffered for export.
 * @implements {LogRecordProcessor}
 */
export class BrowserDimensionsLogRecordProcessor {
    /** @param {boolean} [collectScreenSize=true] */
    constructor(collectScreenSize = true) {
        this._collectScreenSize = collectScreenSize;
    }

    /** @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord */
    onEmit(logRecord) {
        if (
            (logRecord.eventName !== 'browser.navigation' &&
                logRecord.eventName !== 'browser.navigation_timing') ||
            typeof window === 'undefined'
        ) {
            return;
        }

        if (this._collectScreenSize && window.screen) {
            const {width, height} = window.screen;
            if (Number.isFinite(width) && width > 0) {
                logRecord.setAttribute(ATTR_BROWSER_SCREEN_WIDTH, width);
            }
            if (Number.isFinite(height) && height > 0) {
                logRecord.setAttribute(ATTR_BROWSER_SCREEN_HEIGHT, height);
            }
        }

        const {innerWidth, innerHeight} = window;
        if (Number.isFinite(innerWidth) && innerWidth > 0) {
            logRecord.setAttribute(ATTR_BROWSER_VIEWPORT_WIDTH, innerWidth);
        }
        if (Number.isFinite(innerHeight) && innerHeight > 0) {
            logRecord.setAttribute(ATTR_BROWSER_VIEWPORT_HEIGHT, innerHeight);
        }
    }

    forceFlush() {
        return Promise.resolve();
    }

    shutdown() {
        return Promise.resolve();
    }
}
