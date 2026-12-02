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
    EVENT_SESSION_START,
} from '../../lib/semconv.js';
import {createSessionFeature} from '../../lib/session/feature.js';
import {createSdkLogRecordProcessor} from '../../lib/sdk/processors.js';
import {installUnitTestGlobals, MemoryStorage} from './session-utils.js';

installUnitTestGlobals();

function clearWebStorage() {
    globalThis.localStorage.clear();
    globalThis.sessionStorage.clear();
}

/**
 * @param {import('@opentelemetry/api').LogRecord} record
 */
function createWritableLogRecord(record) {
    /** @type {import('@opentelemetry/api').Attributes} */
    const attributes = {...(record.attributes ?? {})};
    return {
        eventName: record.eventName,
        attributes,
        setAttributes(attrs) {
            Object.assign(attributes, attrs);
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

test('createSessionFeature - getComponents returns session trace and log components', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    assert.strictEqual(feature.name, 'sessions');

    const components = feature.getComponents({sampleRate: 1});

    assert.ok(components.traces?.sampler);
    assert.strictEqual(components.traces?.processors?.length, 1);
    assert.ok(components.logs?.sampler);
    assert.strictEqual(components.logs?.processors?.length, 1);
    assert.strictEqual(feature.api.getSession(), undefined);

    feature.start();
    assert.ok(feature.api.getSession()?.id);
});

test('createSessionFeature - session.start log includes session and tab id after processors run', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    const components = feature.getComponents({sampleRate: 1});
    const {emitted, restore} = captureSessionLogsThroughProcessors(components);
    t.after(() => restore());

    feature.start();

    const startLog = emitted.find((r) => r.eventName === EVENT_SESSION_START);
    assert.ok(startLog, 'expected session.start to be emitted');
    const sessionId = startLog.attributes[ATTR_SESSION_ID];
    const tabId = startLog.attributes[ATTR_BROWSER_TAB_ID];
    assert.match(sessionId, /^[0-9a-f-]{36}$/);
    assert.match(tabId, /^[0-9a-f-]{36}$/);
    assert.strictEqual(feature.api.getSession()?.id, sessionId);
});

test('createSessionFeature - shutdown clears the public API session', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    feature.getComponents({sampleRate: 1});
    feature.start();
    assert.ok(feature.api.getSession());

    feature.shutdown();
    assert.strictEqual(feature.api.getSession(), undefined);
});

test('createSessionFeature - each instance exposes its own api object', () => {
    const first = createSessionFeature();
    const second = createSessionFeature();

    assert.notStrictEqual(first.api, second.api);
});

test('createSessionFeature - shutdown on one instance does not clear another', (t) => {
    clearWebStorage();
    const left = createSessionFeature();
    const right = createSessionFeature();
    t.after(() => {
        left.shutdown();
        right.shutdown();
    });

    left.getComponents({sampleRate: 1});
    left.start();
    right.getComponents({sampleRate: 1});
    right.start();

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

    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    assert.deepStrictEqual(feature.getComponents({}), {});
    feature.start();
    assert.strictEqual(feature.api.getSession(), undefined);
});

test('createSessionFeature - session sampler drops spans when the session is not sampled', (t) => {
    clearWebStorage();
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    const components = feature.getComponents({sampleRate: 0});
    feature.start();

    const session = feature.api.getSession();
    assert.strictEqual(session?.sampled, false);

    const decision = components.traces?.sampler?.shouldSample(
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
    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    const components = feature.getComponents({sampleRate: 0});
    feature.start();
    assert.strictEqual(feature.api.getSession()?.sampled, false);
    assert.strictEqual(
        components.logs?.sampler?.shouldSample({
            eventName: 'test.event',
        }),
        false
    );
});

test('createSessionFeature - isolates state across starts in one instance', (t) => {
    const originals = [globalThis.localStorage, globalThis.sessionStorage];
    globalThis.localStorage = new MemoryStorage();
    globalThis.sessionStorage = new MemoryStorage();
    t.after(() => {
        globalThis.localStorage = originals[0];
        globalThis.sessionStorage = originals[1];
    });

    const feature = createSessionFeature();
    t.after(() => feature.shutdown());

    feature.getComponents({sampleRate: 1});
    feature.start();
    const firstId = feature.api.getSession()?.id;
    feature.shutdown();

    feature.getComponents({sampleRate: 1});
    feature.start();
    const secondId = feature.api.getSession()?.id;

    assert.ok(firstId);
    assert.ok(secondId);
});
