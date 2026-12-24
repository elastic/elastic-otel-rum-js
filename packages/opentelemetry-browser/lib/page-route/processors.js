/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {SpanKind} from '@opentelemetry/api';

import {ATTR_URL_TEMPLATE} from '../semconv.js';

/** @typedef {import('./manager.js').PageRouteManager} PageRouteManager */

// Log records of the resource-timing instrumentation describe a request, not
// the page, like client spans.
const EVENT_RESOURCE_TIMING = 'browser.resource_timing';

/**
 * @typedef {{
 *  attributes: Record<string, unknown>;
 *  setAttribute: (key: string, value: string) => unknown;
 * }} Signal
 */

/**
 * @param {Signal} signal
 * @param {PageRouteManager} manager
 */
function addRoute(signal, manager) {
    if (signal.attributes[ATTR_URL_TEMPLATE] !== undefined) {
        return;
    }
    const route = manager.getRoute();
    if (route !== undefined) {
        signal.setAttribute(ATTR_URL_TEMPLATE, route);
    }
}

/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */

/**
 * @typedef {Object} PageRouteSpanProcessorOptions
 * @property {PageRouteManager} manager
 */

/**
 * Adds the page route on span start. Spans that already have a route are
 * left untouched, and so are client spans: on them `url.template` is the
 * template of the request URL, not of the page.
 * @implements {SpanProcessor}
 */
export class PageRouteSpanProcessor {
    /** @type {string} */
    name = 'PageRouteSpanProcessor';

    /** @param {PageRouteSpanProcessorOptions} options */
    constructor(options) {
        this._manager = options.manager;
    }
    /** @param {Signal & {kind?: SpanKind}} span */
    onStart(span) {
        if (span.kind !== SpanKind.CLIENT) {
            addRoute(span, this._manager);
        }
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
 * @typedef {Object} PageRouteLogRecordProcessorOptions
 * @property {PageRouteManager} manager
 */

/**
 * Adds the page route on log emit, except on resource timings that describe
 * a request. Must be registered before exporting processors since records
 * become read-only after all `onEmit` calls.
 */
export class PageRouteLogRecordProcessor {
    /** @type {string} */
    name = 'PageRouteLogRecordProcessor';

    /** @param {PageRouteLogRecordProcessorOptions} options */
    constructor(options) {
        this._manager = options.manager;
    }
    /** @param {Signal & {eventName?: string}} logRecord */
    onEmit(logRecord) {
        if (logRecord.eventName !== EVENT_RESOURCE_TIMING) {
            addRoute(logRecord, this._manager);
        }
    }
    forceFlush() {
        return Promise.resolve();
    }
    shutdown() {
        return Promise.resolve();
    }
}
