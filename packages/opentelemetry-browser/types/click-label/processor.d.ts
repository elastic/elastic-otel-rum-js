/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/** @typedef {import('./click-tracker.js').ClickTracker} ClickTracker */
/** @typedef {import('./resolve.js').ResolveClickNameOptions} ResolveClickNameOptions */
/**
 * @typedef {Object} ClickNameLogRecordProcessorOptions
 * @property {ClickTracker} tracker
 * @property {ResolveClickNameOptions} resolveOptions
 */
/**
 * Adds `browser.user_action.name` and `browser.user_action.name_source` to
 * the click log records. Must be registered before exporting processors since
 * records become read-only after all `onEmit` calls.
 * @implements {LogRecordProcessor}
 */
export class ClickNameLogRecordProcessor implements LogRecordProcessor {
    /** @param {ClickNameLogRecordProcessorOptions} options */
    constructor({ tracker, resolveOptions }: ClickNameLogRecordProcessorOptions);
    /** @type {string} */
    name: string;
    _tracker: import("./click-tracker.js").ClickTracker;
    _resolveOptions: import("./resolve.js").ResolveClickNameOptions;
    /** @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord */
    onEmit(logRecord: import("@opentelemetry/sdk-logs").ReadWriteLogRecord): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type ClickTracker = import("./click-tracker.js").ClickTracker;
export type ResolveClickNameOptions = import("./resolve.js").ResolveClickNameOptions;
export type ClickNameLogRecordProcessorOptions = {
    tracker: ClickTracker;
    resolveOptions: ResolveClickNameOptions;
};
