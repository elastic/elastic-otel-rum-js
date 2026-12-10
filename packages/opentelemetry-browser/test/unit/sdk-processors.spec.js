/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {diag} from '@opentelemetry/api';

import {
    createSdkLogRecordProcessor,
    createSdkSpanProcessor,
} from '../../lib/sdk/processors.js';

function createSpanProcessorMock() {
    return {
        onStart: mock.fn(() => undefined),
        onEnding: mock.fn(() => undefined),
        onEnd: mock.fn(() => undefined),
        forceFlush: mock.fn(() => Promise.resolve()),
        shutdown: mock.fn(() => Promise.resolve()),
    };
}

function createLogRecordProcessorMock() {
    return {
        onEmit: mock.fn(() => undefined),
        forceFlush: mock.fn(() => Promise.resolve()),
        shutdown: mock.fn(() => Promise.resolve()),
    };
}

test('createSdkSpanProcessor - forwards onStart, onEnding, and onEnd to every processor', () => {
    const processors = [createSpanProcessorMock(), createSpanProcessorMock()];
    const composite = createSdkSpanProcessor(processors);
    const span = {};
    const parentContext = {};

    // @ts-expect-error -- partial span for testing
    composite.onStart(span, parentContext);
    // @ts-expect-error -- partial span for testing
    composite.onEnding(span);
    // @ts-expect-error -- partial span for testing
    composite.onEnd(span);

    for (const p of processors) {
        assert.strictEqual(p.onStart.mock.callCount(), 1);
        assert.deepStrictEqual(p.onStart.mock.calls[0].arguments, [
            span,
            parentContext,
        ]);
        assert.strictEqual(p.onEnding.mock.callCount(), 1);
        assert.deepStrictEqual(p.onEnding.mock.calls[0].arguments, [span]);
        assert.strictEqual(p.onEnd.mock.callCount(), 1);
        assert.deepStrictEqual(p.onEnd.mock.calls[0].arguments, [span]);
    }

    mock.reset();
});

test('createSdkSpanProcessor - skips onEnding when a child processor omits it', () => {
    const withEnding = createSpanProcessorMock();
    const withoutEnding = {
        onStart: mock.fn(() => undefined),
        onEnd: mock.fn(() => undefined),
        forceFlush: mock.fn(() => Promise.resolve()),
        shutdown: mock.fn(() => Promise.resolve()),
    };
    const composite = createSdkSpanProcessor([withEnding, withoutEnding]);
    const span = {};

    // @ts-expect-error -- partial span for testing
    composite.onEnding(span);

    assert.strictEqual(withEnding.onEnding.mock.callCount(), 1);
    mock.reset();
});

test('createSdkSpanProcessor - continues after onStart failure and warns', () => {
    const warn = mock.method(diag, 'warn', () => undefined);
    const failing = createSpanProcessorMock();
    failing.onStart = mock.fn(() => {
        throw new Error('onStart failed');
    });
    const succeeding = createSpanProcessorMock();
    const composite = createSdkSpanProcessor([failing, succeeding]);
    const span = {};
    const parentContext = {};

    // @ts-expect-error -- partial span for testing
    composite.onStart(span, parentContext);

    assert.strictEqual(succeeding.onStart.mock.callCount(), 1);
    assert.strictEqual(warn.mock.callCount(), 1);
    assert.strictEqual(
        warn.mock.calls[0].arguments[0],
        'Span processor onStart failed'
    );

    warn.mock.restore();
    mock.reset();
});

test('createSdkSpanProcessor - forceFlush and shutdown reject when any child rejects', async () => {
    const err = new Error('flush failed');
    const processors = [
        createSpanProcessorMock(),
        {
            ...createSpanProcessorMock(),
            forceFlush: mock.fn(() => Promise.reject(err)),
            shutdown: mock.fn(() => Promise.reject(err)),
        },
    ];
    const composite = createSdkSpanProcessor(processors);

    await assert.rejects(() => composite.forceFlush(), err);
    await assert.rejects(() => composite.shutdown(), err);

    mock.reset();
});

test('createSdkSpanProcessor - uses the live processors array reference', () => {
    /** @type {import('@opentelemetry/sdk-trace').SpanProcessor[]} */
    const processors = [];
    const composite = createSdkSpanProcessor(processors);
    const added = createSpanProcessorMock();
    processors.push(added);
    const span = {};
    const parentContext = {};

    // @ts-expect-error -- partial span for testing
    composite.onStart(span, parentContext);

    assert.strictEqual(added.onStart.mock.callCount(), 1);
    mock.reset();
});

test('createSdkLogRecordProcessor - forwards onEmit to every processor', () => {
    const processors = [
        createLogRecordProcessorMock(),
        createLogRecordProcessorMock(),
    ];
    const composite = createSdkLogRecordProcessor(processors);
    const logRecord = {};
    const context = {};

    // @ts-expect-error -- partial log record for testing
    composite.onEmit(logRecord, context);

    for (const p of processors) {
        assert.strictEqual(p.onEmit.mock.callCount(), 1);
        assert.deepStrictEqual(p.onEmit.mock.calls[0].arguments, [
            logRecord,
            context,
        ]);
    }

    mock.reset();
});

test('createSdkLogRecordProcessor - continues after onEmit failure and warns', () => {
    const warn = mock.method(diag, 'warn', () => undefined);
    const failing = createLogRecordProcessorMock();
    failing.onEmit = mock.fn(() => {
        throw new Error('onEmit failed');
    });
    const succeeding = createLogRecordProcessorMock();
    const composite = createSdkLogRecordProcessor([failing, succeeding]);
    const logRecord = {};
    const context = {};

    // @ts-expect-error -- partial log record for testing
    composite.onEmit(logRecord, context);

    assert.strictEqual(succeeding.onEmit.mock.callCount(), 1);
    assert.strictEqual(warn.mock.callCount(), 1);
    assert.strictEqual(
        warn.mock.calls[0].arguments[0],
        'LogRecord processor onEmit failed'
    );

    warn.mock.restore();
    mock.reset();
});

test('createSdkLogRecordProcessor - forwards forceFlush options and rejects on failure', async () => {
    const err = new Error('shutdown failed');
    const options = {timeoutMillis: 1000};
    const processors = [
        createLogRecordProcessorMock(),
        {
            ...createLogRecordProcessorMock(),
            forceFlush: mock.fn(() => Promise.reject(err)),
            shutdown: mock.fn(() => Promise.reject(err)),
        },
    ];
    const composite = createSdkLogRecordProcessor(processors);

    assert.strictEqual(
        processors[0].forceFlush.mock.calls.length,
        0,
        'forceFlush is lazy until invoked'
    );

    await assert.rejects(() => composite.forceFlush(options), err);
    assert.deepStrictEqual(processors[0].forceFlush.mock.calls[0].arguments, [
        options,
    ]);

    await assert.rejects(() => composite.shutdown(), err);

    mock.reset();
});
