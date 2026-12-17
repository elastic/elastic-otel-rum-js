/** @typedef {import('./manager.js').SessionManager} SessionManager */
/** @typedef {import('@opentelemetry/sdk-trace').SpanProcessor} SpanProcessor */
/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/**
 * @typedef {Object} SessionSpanProcessorOptions
 * @property {SessionManager} manager
 */
/**
 * Adds session attributes on span start.
 * @implements {SpanProcessor}
 */
export class SessionSpanProcessor implements SpanProcessor {
    /** @param {SessionSpanProcessorOptions} options */
    constructor(options: SessionSpanProcessorOptions);
    /** @type {string} */
    name: string;
    _manager: import("./manager.js").SessionManager;
    /**
     * @param {import('@opentelemetry/sdk-trace').Span} span
     */
    onStart(span: import("@opentelemetry/sdk-trace").Span): void;
    onEnd(): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
/**
 * @typedef {Object} SessionLogAttributesProcessorOptions
 * @property {SessionManager} manager
 */
/**
 * Adds session attributes (without `session.sequence`) on log emit. Must be
 * registered before exporting processors since records become read-only after
 * all `onEmit` calls.
 * @implements {LogRecordProcessor}
 */
export class SessionLogAttributesProcessor implements LogRecordProcessor {
    /** @param {SessionLogAttributesProcessorOptions} options */
    constructor(options: SessionLogAttributesProcessorOptions);
    /** @type {string} */
    name: string;
    _manager: import("./manager.js").SessionManager;
    /**
     * @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord
     */
    onEmit(logRecord: import("@opentelemetry/sdk-logs").ReadWriteLogRecord): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
/**
 * @typedef {Object} SessionLogSequenceProcessorOptions
 * @property {SessionManager} manager
 */
/**
 * Adds `session.sequence` on log emit when the record already has
 * {@link ATTR_SESSION_ID} from {@link SessionLogAttributesProcessor}. Register
 * after that processor and before exporting processors.
 * @implements {LogRecordProcessor}
 */
export class SessionLogSequenceProcessor implements LogRecordProcessor {
    /** @param {SessionLogSequenceProcessorOptions} options */
    constructor(options: SessionLogSequenceProcessorOptions);
    /** @type {string} */
    name: string;
    _manager: import("./manager.js").SessionManager;
    /**
     * @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord
     */
    onEmit(logRecord: import("@opentelemetry/sdk-logs").ReadWriteLogRecord): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
export type SessionManager = import("./manager.js").SessionManager;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type SessionSpanProcessorOptions = {
    manager: SessionManager;
};
export type SessionLogAttributesProcessorOptions = {
    manager: SessionManager;
};
export type SessionLogSequenceProcessorOptions = {
    manager: SessionManager;
};
