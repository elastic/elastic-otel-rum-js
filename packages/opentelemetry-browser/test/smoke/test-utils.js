/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @typedef {{
 *  resource: { attributes: Record<string, any> };
 *  scope: {name: string; version: string};
 *  traceId: string;
 *  spanId: string;
 *  name: string;
 *  kind: string;
 *  status: string;
 *  startTimeUnixNano: string;
 *  endTimeUnixNano: string;
 *  attributes: Record<string, any>;
 * }} CollectedSpan
 */
/**
 * @typedef {{
 *  scope: {name: string; version: string};
 *  eventName: string;
 *  severityNumber: number;
 *  timeUnixNano: string;
 *  observedTimeUnixNano: string;
 *  body: any;
 *  attributes: Record<string, any>;
 * }} CollectedLog
 */

/**
 * @typedef {{
 *  getRequests: () => any[];
 *  getSpans: (options?: {flush: boolean}) => Promise<CollectedSpan[]>;
 *  getMetrics: (options?: {flush: boolean}) => Promise<any[]>;
 *  getLogs: (options?: {flush: boolean}) => Promise<any[]>;
 *  clear: () => void;
 * }} Collector
 */

/**
 * Registers fake logger and tracer providers on the global OpenTelemetry API
 * registry before the page (and EDOT) load. Telemetry routed through these
 * sinks is stored on `globalThis.__preexistingLoggerRecords` and
 * `globalThis.__preexistingSpans`.
 * @param {import('@playwright/test').Page} page
 */
export async function installPreexistingOtelProviders(page) {
    await page.addInitScript(() => {
        // @ts-ignore
        globalThis.__preexistingLoggerRecords = [];
        // @ts-ignore
        globalThis.__preexistingSpans = [];
        const loggerProvider = {
            getLogger() {
                return {
                    enabled() {
                        return true;
                    },
                    // @ts-ignore
                    emit(record) {
                        // @ts-ignore
                        globalThis.__preexistingLoggerRecords.push(record);
                    },
                };
            },
        };
        const tracerProvider = {
            getTracer() {
                const span = {
                    spanContext() {
                        return {
                            traceId: '0'.repeat(32),
                            spanId: '0'.repeat(16),
                            traceFlags: 0,
                        };
                    },
                    setAttribute() {
                        return span;
                    },
                    setAttributes() {
                        return span;
                    },
                    addEvent() {
                        return span;
                    },
                    setStatus() {
                        return span;
                    },
                    updateName() {
                        return span;
                    },
                    end() {},
                    isRecording() {
                        return false;
                    },
                    recordException() {},
                };
                return {
                    // @ts-ignore
                    startSpan(name) {
                        // @ts-ignore
                        globalThis.__preexistingSpans.push({
                            name,
                            kind: 'startSpan',
                        });
                        return span;
                    },
                    // @ts-ignore
                    startActiveSpan(name, options, fn) {
                        // @ts-ignore
                        globalThis.__preexistingSpans.push({
                            name,
                            kind: 'startActiveSpan',
                        });
                        if (typeof options === 'function') {
                            return options(span);
                        }
                        return fn(span);
                    },
                };
            },
        };
        const apiKey = Symbol.for('opentelemetry.js.api.1');
        // @ts-ignore
        globalThis[apiKey] = globalThis[apiKey] || {};
        // @ts-ignore
        globalThis[apiKey].logs = loggerProvider;
        // @ts-ignore
        globalThis[apiKey].trace = tracerProvider;
    });
}

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<any[]>}
 */
export async function getPreexistingLoggerRecords(page) {
    return page.evaluate(
        // @ts-ignore
        () => /** @type {any[]} */ (globalThis.__preexistingLoggerRecords ?? [])
    );
}

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<any[]>}
 */
export async function getPreexistingSpans(page) {
    return page.evaluate(
        // @ts-ignore
        () => /** @type {any[]} */ (globalThis.__preexistingSpans ?? [])
    );
}

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Collector}
 */
export function createCollector(page) {
    /** @type {Record<string, any>} */
    const raw = {
        requests: [],
        traces: [],
        metrics: [],
        logs: [],
    };
    // intercept EDOT exports
    page.route(/\/v1\/(traces|metrics|logs)$/, async (route, req) => {
        const url = req.url();
        const payload = req.postData();
        const signal = url.split('/').pop();
        const data = payload && JSON.parse(payload);

        // Add only if data & signal available
        if (data && signal) {
            raw[signal].push(data);
            raw.requests.push({
                url,
                data,
                headers: req.headers(),
            });
        } else {
            console.warn(
                `Error adding data to endpoint ${url}: ${data ? 'signal' : 'data'} is missing.`
            );
        }
        await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: '',
        });
    });
    /**
     *
     * @param {'traces' | 'metrics' | 'logs'} signal
     * @param {boolean} flush
     * @returns {Promise<any[]>}
     */
    const waitForData = async (signal, flush) => {
        // Is there any situation we prefer to wait?
        // - yes, for fetch instrumentation tests
        // Processors flush on `visibilitychange` events. Refs:
        // - SpanProcessor: https://github.com/open-telemetry/opentelemetry-js/blob/59dac70d00d46fa56b2b921cf721fd922730f23d/packages/sdk-trace/src/platform/browser/export/BatchSpanProcessor.ts#L25
        // - LogRecordProcessor: https://github.com/open-telemetry/opentelemetry-js/blob/59dac70d00d46fa56b2b921cf721fd922730f23d/experimental/packages/sdk-logs/src/platform/browser/export/BatchLogRecordProcessor.ts#L41
        if (flush) {
            await page.evaluate(() => {
                Object.defineProperty(document, 'visibilityState', {
                    value: 'hidden',
                    configurable: true,
                });
                document.dispatchEvent(new Event('visibilitychange'));
                Object.defineProperty(document, 'visibilityState', {
                    value: 'visible',
                    configurable: true,
                });
            });
        }

        return new Promise((resolve, reject) => {
            // The default export interval is 5secs. Although we flushed we wait for a little longer to
            // give the EDOT time to export. If we could configure the interval we
            // could pass a lower value to speed up tests wihtou flushing. Do we want this config to be public?
            const timeout = 7_000;
            const start = Date.now();
            const intervalId = setInterval(() => {
                const hasData = raw[signal].length > 0;
                const timedOut = Date.now() - start > timeout;
                if (hasData) {
                    clearInterval(intervalId);
                    resolve(raw[signal]);
                } else if (timedOut) {
                    clearInterval(intervalId);
                    reject(
                        new Error(
                            `No new "${signal}" received in ${timeout}ms"`
                        )
                    );
                }
            }, 50);
        });
    };

    return {
        getRequests() {
            return raw.requests;
        },
        async getSpans(options = {flush: true}) {
            const rawTraces = await waitForData('traces', options.flush);
            /** @type {CollectedSpan[]} */
            const spans = [];
            rawTraces.forEach((trace) => {
                trace.resourceSpans.forEach(
                    (/** @type {any} */ resourceSpan) => {
                        normalizeAttributes(resourceSpan.resource);
                        resourceSpan.scopeSpans.forEach(
                            (/** @type {any} */ scopeSpan) => {
                                scopeSpan.spans.forEach(
                                    (/** @type {any} */ span) => {
                                        normalizeSpan(span);
                                        span.resource = resourceSpan.resource;
                                        span.scope = scopeSpan.scope;
                                        spans.push(span);
                                    }
                                );
                            }
                        );
                    }
                );
            });
            return spans;
        },
        async getMetrics(options = {flush: true}) {
            // @ts-ignore
            const rawMetrics = await waitForData('metrics', options.flush);
            // TODO: normalization
            /** @type {any[]} */
            const metrics = [];
            return metrics;
        },
        async getLogs(options = {flush: true}) {
            /** @type {CollectedLog[]} */
            const records = [];
            const rawLogs = await waitForData('logs', options.flush);
            rawLogs.forEach((logs) => {
                logs.resourceLogs.forEach((/** @type {any} */ resourceLogs) => {
                    normalizeAttributes(resourceLogs.resource);
                    resourceLogs.scopeLogs.forEach(
                        (/** @type {any} */ scopeLog) => {
                            scopeLog.logRecords.forEach(
                                (/** @type {any} */ logRecord) => {
                                    normalizeAttributes(logRecord);
                                    logRecord.resource = resourceLogs.resource;
                                    logRecord.scope = scopeLog.scope;
                                    records.push(logRecord);
                                }
                            );
                        }
                    );
                });
            });
            return records;
        },
        clear() {
            // Clear all arrays
            Object.keys(raw).forEach((k) => (raw[k].length = 0));
        },
    };
}

/**
 * @callback RouteHook
 * @param {import('@playwright/test').Request} req
 * @returns {undefined | Parameters<import('@playwright/test').Route['fulfill']>[0]}
 */
/**
 * @param {import('@playwright/test').Page} page
 * @param {RouteHook} [hook]
 * @returns {Promise<void>}
 */
export async function addRoutes(page, hook) {
    // @ts-expect-error -- accessing custom property
    await page.waitForFunction(() => window.__ROUTES__ !== undefined);

    /** @type {Record<string, any>} */
    // @ts-expect-error -- accessing custom property
    const pageRoutes = await page.evaluate(() => window.__ROUTES__ || {});

    if (typeof pageRoutes !== 'object') {
        console.error(
            `Routes defined on page is not an object "${pageRoutes}"`
        );
        return;
    }

    const routeUrls = Object.keys(pageRoutes);
    if (routeUrls.length === 0) {
        console.warn(`Page has not routes defined.`);
        return;
    }

    return Promise.all(
        routeUrls.map((url) =>
            page.route(url, (route, req) => {
                // Run the hook and fulfill with its return value if defined
                // Fallback to the value defined in the page.
                route.fulfill((hook && hook(req)) || pageRoutes[url]);
            })
        )
    ).then(() => undefined);
}

// -- helper functions
/** @type {Record<number, string>} */
const StatusCodeMap = {
    0: 'STATUS_CODE_UNSET',
    1: 'STATUS_CODE_OK',
    2: 'STATUS_CODE_ERROR',
};
/** @type {Record<number, string>} */
const SpanKindMap = {
    0: 'SPAN_KIND_UNSPECIFIED',
    1: 'SPAN_KIND_INTERNAL',
    2: 'SPAN_KIND_SERVER',
    3: 'SPAN_KIND_CLIENT',
    4: 'SPAN_KIND_PRODUCER',
    5: 'SPAN_KIND_CONSUMER',
};

/**
 * @param {any} span
 */
function normalizeSpan(span) {
    // Set some properties from enum to a string
    if (typeof span.kind === 'number') {
        span.kind = SpanKindMap[span.kind];
    }
    if (typeof span.status?.code === 'number') {
        span.status = StatusCodeMap[span.status.code];
    }

    // normalize Attributes
    normalizeAttributes(span);
    if (Array.isArray(span.events)) {
        span.events.forEach(normalizeAttributes);
    }
}

/**
 * @param {any} obj
 */
function normalizeAttributes(obj) {
    const {attributes} = obj;
    if (Array.isArray(attributes)) {
        /** @type {Record<string, any>} */
        const attrs = {};
        for (let i = 0; i < attributes.length; i++) {
            const attr = attributes[i];
            attrs[attr.key] = normAttrValue(attr.value);
        }
        obj.attributes = attrs;
    }
}

/**
 * Normalize an 'attributes' value, for example in:
 *      [ { key: 'telemetry.sdk.version', value: { stringValue: '1.19.0' } },
 *        { key: 'process.pid', value: { intValue: '19667' } } ]
 * to a value for converting 'attributes' to a simpler object, e.g.:
 *      { 'telemetry.sdk.version': '1.19.0',
 *        'process.pid': 19667 }
 *
 * NOTE: extracted from https://github.com/elastic/elastic-otel-node/blob/3b35a3eb1a1a1f0459c2a61cc4717f84a9565fb6/packages/mockotlpserver/lib/normalize.js#L50
 * with a couple of changes assuming only JSON payloads are received
 * @param {any} v
 * @returns {any}
 */
function normAttrValue(v) {
    if ('stringValue' in v) {
        return v.stringValue;
    } else if ('boolValue' in v) {
        return v.boolValue;
    } else if ('doubleValue' in v) {
        return v.doubleValue;
    } else if ('arrayValue' in v) {
        return v.arrayValue.values.map(normAttrValue);
    } else if ('intValue' in v) {
        // The OTLP/json serialization uses JS Number for these, so we'll
        // do the same. TODO: Is there not a concern with a 64-bit value?
        if (typeof v.intValue === 'number') {
            return v.intValue;
        } else if (typeof v.intValue === 'string') {
            return Number(v.intValue);
        }
    } else if ('kvlistValue' in v) {
        /** @type {Record<string, any>} */
        const obj = {};
        if (v.kvlistValue.values) {
            for (let keyValue of v.kvlistValue.values) {
                obj[keyValue.key] = normAttrValue(keyValue.value);
            }
        }
        return obj;
    } else if (Object.keys(v).length === 0) {
        // Representing an empty value:
        // - proto serialization: KeyValue { key: 'signal', value: AnyValue {} }
        // - json serialization: { key: 'code', value: {} }
        // This normalization will use `null`.
        return null;
    }
    throw new Error(
        `unexpected type of attributes value: ${JSON.stringify(v)}`
    );
}
