/**
 * Adds the current screen and layout viewport to every span when it starts.
 * Must be registered before exporting processors since spans become read-only
 * once they end.
 * @implements {SpanProcessor}
 */
export class BrowserDimensionsSpanProcessor implements SpanProcessor {
    /** @param {boolean} [collectScreenSize=true] */
    constructor(collectScreenSize?: boolean);
    _collectScreenSize: boolean;
    /** @param {AttributeTarget} span */
    onStart(span: AttributeTarget): void;
    onEnd(): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
/**
 * Adds the current screen and layout viewport to every log record when it is
 * emitted, before it is buffered for export.
 * @implements {LogRecordProcessor}
 */
export class BrowserDimensionsLogRecordProcessor implements LogRecordProcessor {
    /** @param {boolean} [collectScreenSize=true] */
    constructor(collectScreenSize?: boolean);
    _collectScreenSize: boolean;
    /** @param {AttributeTarget} logRecord */
    onEmit(logRecord: AttributeTarget): void;
    forceFlush(): Promise<void>;
    shutdown(): Promise<void>;
}
export type LogRecordProcessor = import("@opentelemetry/sdk-logs").LogRecordProcessor;
export type SpanProcessor = import("@opentelemetry/sdk-trace").SpanProcessor;
export type AttributeTarget = {
    setAttribute(key: string, value: number): unknown;
};
