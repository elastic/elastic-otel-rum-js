/** @typedef {import('@opentelemetry/sdk-logs').LogRecordProcessor} LogRecordProcessor */
/**
 * Adds the current layout viewport to page-load and SPA navigation records
 * when they are emitted, before they are buffered for export.
 * @implements {LogRecordProcessor}
 */
export class ViewportLogRecordProcessor implements LogRecordProcessor {
    /** @param {import('@opentelemetry/sdk-logs').ReadWriteLogRecord} logRecord */
    onEmit(logRecord: import("@opentelemetry/sdk-logs").ReadWriteLogRecord): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
