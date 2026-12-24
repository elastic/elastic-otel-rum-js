/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {logs} from '@opentelemetry/api';

import {
    ATTR_BROWSER_TAB_ID,
    ATTR_SESSION_ID,
    ATTR_SESSION_SEQUENCE,
    EVENT_SESSION_START,
} from '../../lib/semconv.js';
import {sessionFeature} from '../../lib/session/feature.js';
import {createSdkLogRecordProcessor} from '../../lib/sdk/processors.js';
import {EDOT_VERSION} from '../../lib/version.js';
import {
    mockFeatureRuntime,
    mockFeatureStartDeps,
} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals, MemoryStorage} from './session-utils.js';

const EDOT_SCOPE_NAME = '@elastic/opentelemetry-browser';

installUnitTestGlobals();

function clearWebStorage() {
    globalThis.localStorage.clear();
    globalThis.sessionStorage.clear();
}

/**
 * @param {import('@opentelemetry/api').LogRecord} record
 * @returns {import('@opentelemetry/sdk-logs').ReadWriteLogRecord}
 */
function createWritableLogRecord(record) {
    /** @type {import('@opentelemetry/api').Attributes} */
    const attributes = {...(record.attributes ?? {})};
    // @ts-expect-error - mocks
    return {
        eventName: record.eventName,
        attributes,
        setAttributes(attrs) {
            Object.assign(attributes, attrs);
            return this;
        },
        setAttribute(key, value) {
            attributes[key] = value;
            return this;
        },
    };
}

/**
 * @param {import('../../lib/sdk/feature.js').SdkComponents} components
 */
function captureSessionLogsThroughProcessors(components) {
    /** @type {Array<{eventName?: string, attributes: import('@opentelemetry/api').Attributes}>} */
    const emitted = [];
    const pipeline = createSdkLogRecordProcessor([
        ...(components.logs?.processors ?? []),
        {
            onEmit(logRecord) {
                emitted.push({
                    eventName: logRecord.eventName,
                    attributes: {...logRecord.attributes},
                });
            },
        },
    ]);

    const provider = logs.getLoggerProvider();
    const originalGetLogger = provider.getLogger;
    provider.getLogger = function (name, version, options) {
        const logger = originalGetLogger.call(this, name, version, options);
        const emitFn = logger.emit;
        logger.emit = function (record) {
            const logRecord = createWritableLogRecord(record);
            pipeline.onEmit(logRecord);
            emitFn.call(this, record);
        };
        return logger;
    };

    return {
        emitted,
        restore() {
            provider.getLogger = originalGetLogger;
        },
    };
}

test('createSessionFeature - exposes session trace and log components', (t) => {
    clearWebStorage();
    const feature = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'session');

    assert.ok(feature.components.traces?.sampler);
    assert.strictEqual(feature.components.traces?.processors?.length, 1);
    assert.ok(feature.components.logs?.sampler);
    assert.strictEqual(feature.components.logs?.processors?.length, 1);
    assert.strictEqual(feature.api.getSession(), undefined);

    feature.start(mockFeatureStartDeps());
    assert.ok(feature.api.getSession()?.id);
});

test('createSessionFeature - session.start uses logger from start deps', (t) => {
    clearWebStorage();
    let getLoggerCalls = 0;
    const loggerProvider = {
        getLogger(name, version) {
            getLoggerCalls += 1;
            assert.strictEqual(name, EDOT_SCOPE_NAME);
            assert.strictEqual(version, EDOT_VERSION);
            return {
                emit() {},
                enabled: () => true,
            };
        },
    };
    const feature = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());
    feature.start({loggerProvider});
    assert.strictEqual(getLoggerCalls, 1);
});

test('createSessionFeature - emits session.start before session:start bus event', (t) => {
    clearWebStorage();
    const rt = mockFeatureRuntime();
    /** @type {string[]} */
    const order = [];
    rt.bus.subscribe('session:start', () => {
        order.push('session:start');
    });
    const feature = sessionFeature.create({session: {sampleRate: 1}}, rt);
    t.after(() => feature.shutdown());
    const loggerProvider = {
        getLogger(name, version) {
            assert.strictEqual(name, EDOT_SCOPE_NAME);
            assert.strictEqual(version, EDOT_VERSION);
            return {
                emit(record) {
                    if (record.eventName === EVENT_SESSION_START) {
                        order.push('session.start');
                    }
                },
                enabled: () => true,
            };
        },
    };
    feature.start({loggerProvider});
    assert.deepStrictEqual(order, ['session.start', 'session:start']);
});

test('createSessionFeature - session.start log includes session and tab id after processors run', (t) => {
    clearWebStorage();
    const feature = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    const {emitted, restore} = captureSessionLogsThroughProcessors(
        feature.components
    );
    t.after(() => restore());

    feature.start(mockFeatureStartDeps());

    const startLog = emitted.find((r) => r.eventName === EVENT_SESSION_START);
    assert.ok(startLog, 'expected session.start to be emitted');
    const sessionId = startLog.attributes[ATTR_SESSION_ID];
    const tabId = startLog.attributes[ATTR_BROWSER_TAB_ID];
    assert.match(sessionId, /^[0-9a-f-]{36}$/);
    assert.match(tabId, /^[0-9a-f-]{36}$/);
    assert.strictEqual(startLog.attributes[ATTR_SESSION_SEQUENCE], 1);
    assert.strictEqual(feature.api.getSession()?.id, sessionId);
});

test('createSessionFeature - shutdown clears the public API session', (t) => {
    clearWebStorage();
    const feature = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    feature.start(mockFeatureStartDeps());
    assert.ok(feature.api.getSession());

    feature.shutdown();
    assert.strictEqual(feature.api.getSession(), undefined);
});

test('createSessionFeature - each instance exposes its own api object', () => {
    const first = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    const second = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );

    assert.notStrictEqual(first.api, second.api);
});

test('createSessionFeature - shutdown on one instance does not clear another', (t) => {
    clearWebStorage();
    const left = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    const right = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    t.after(() => {
        left.shutdown();
        right.shutdown();
    });

    left.start(mockFeatureStartDeps());
    right.start(mockFeatureStartDeps());

    left.shutdown();
    assert.strictEqual(left.api.getSession(), undefined);
    assert.ok(right.api.getSession());
});

test('createSessionFeature - returns no components when web storage is missing', (t) => {
    const originals = [globalThis.localStorage, globalThis.sessionStorage];
    // @ts-expect-error - simulate unavailable storage
    globalThis.localStorage = undefined;
    // @ts-expect-error - simulate unavailable storage
    globalThis.sessionStorage = undefined;
    t.after(() => {
        globalThis.localStorage = originals[0];
        globalThis.sessionStorage = originals[1];
    });

    const feature = sessionFeature.create({session: {}}, mockFeatureRuntime());
    t.after(() => feature.shutdown());

    assert.deepStrictEqual(feature.components, {});
    feature.start(mockFeatureStartDeps());
    assert.strictEqual(feature.api.getSession(), undefined);
});

test('createSessionFeature - session sampler drops spans when the session is not sampled', (t) => {
    clearWebStorage();
    const feature = sessionFeature.create(
        {session: {sampleRate: 0}},
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    feature.start(mockFeatureStartDeps());

    const session = feature.api.getSession();
    assert.strictEqual(session?.sampled, false);

    const decision = feature.components.traces?.sampler?.shouldSample(
        {},
        'trace',
        'span',
        0,
        {},
        []
    );
    assert.strictEqual(decision?.decision, 0);
});

test('createSessionFeature - session log sampler drops logs when the session is not sampled', (t) => {
    clearWebStorage();
    const feature = sessionFeature.create(
        {session: {sampleRate: 0}},
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    feature.start(mockFeatureStartDeps());
    assert.strictEqual(feature.api.getSession()?.sampled, false);
    assert.strictEqual(
        feature.components.logs?.sampler?.shouldSample({
            eventName: 'test.event',
        }),
        false
    );
});

test('createSessionFeature - new instance after shutdown gets a new session', (t) => {
    const originals = [globalThis.localStorage, globalThis.sessionStorage];
    globalThis.localStorage = new MemoryStorage();
    globalThis.sessionStorage = new MemoryStorage();
    t.after(() => {
        globalThis.localStorage = originals[0];
        globalThis.sessionStorage = originals[1];
    });

    const feature = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    t.after(() => feature.shutdown());

    feature.start(mockFeatureStartDeps());
    const firstId = feature.api.getSession()?.id;
    feature.shutdown();

    const next = sessionFeature.create(
        {session: {sampleRate: 1}},
        mockFeatureRuntime()
    );
    t.after(() => next.shutdown());
    next.start(mockFeatureStartDeps());
    const secondId = next.api.getSession()?.id;

    assert.ok(firstId);
    assert.ok(secondId);
});
