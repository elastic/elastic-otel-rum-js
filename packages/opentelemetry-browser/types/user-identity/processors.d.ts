/** @typedef {import('./manager.js').UserManager} UserManager */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/**
 * @typedef {Object} UserSpanProcessorOptions
 * @property {UserManager} manager
 */
/**
 * Adds user attributes on span start.
 * @implements {SpanProcessor}
 */
export class UserSpanProcessor implements SpanProcessor {
    /** @param {UserSpanProcessorOptions} options */
    constructor(options: UserSpanProcessorOptions);
    /** @type {string} */
    name: string;
    _manager: import("./manager.js").UserManager;
    /** @param {import('@opentelemetry/sdk-trace').Span} span */
    onStart(span: import("@opentelemetry/sdk-trace").Span): void;
    onEnd(): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/**
 * @typedef {Object} UserLogRecordProcessorOptions
 * @property {UserManager} manager
 */
/**
 * Adds user attributes on log emit. Must be registered before exporting
 * processors since records become read-only after all `onEmit` calls.
 * @implements {LogRecordProcessor}
 */
export class UserLogRecordProcessor implements LogRecordProcessor {
    /** @param {UserLogRecordProcessorOptions} options */
    constructor(options: UserLogRecordProcessorOptions);
    /** @type {string} */
    name: string;
    _manager: import("./manager.js").UserManager;
    /** @param {{setAttributes: (attrs: import('@opentelemetry/api').Attributes) => unknown}} logRecord */
    onEmit(logRecord: {
        setAttributes: (attrs: import("@opentelemetry/api").Attributes) => unknown;
    }): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
export type UserManager = import("./manager.js").UserManager;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type UserSpanProcessorOptions = {
    manager: UserManager;
};
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type UserLogRecordProcessorOptions = {
    manager: UserManager;
};
