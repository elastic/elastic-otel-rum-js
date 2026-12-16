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
export class PageRouteSpanProcessor implements SpanProcessor {
    /** @param {PageRouteSpanProcessorOptions} options */
    constructor(options: PageRouteSpanProcessorOptions);
    /** @type {string} */
    name: string;
    _manager: import("./manager.js").PageRouteManager;
    /** @param {Signal & {kind?: SpanKind}} span */
    onStart(span: Signal & {
        kind?: SpanKind;
    }): void;
    onEnd(): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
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
    /** @param {PageRouteLogRecordProcessorOptions} options */
    constructor(options: PageRouteLogRecordProcessorOptions);
    /** @type {string} */
    name: string;
    _manager: import("./manager.js").PageRouteManager;
    /** @param {Signal & {eventName?: string}} logRecord */
    onEmit(logRecord: Signal & {
        eventName?: string;
    }): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
export type Signal = {
    attributes: Record<string, unknown>;
    setAttribute: (key: string, value: string) => unknown;
};
export type PageRouteManager = import("./manager.js").PageRouteManager;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type PageRouteSpanProcessorOptions = {
    manager: PageRouteManager;
};
export type PageRouteLogRecordProcessorOptions = {
    manager: PageRouteManager;
};
import { SpanKind } from '@opentelemetry/api';
