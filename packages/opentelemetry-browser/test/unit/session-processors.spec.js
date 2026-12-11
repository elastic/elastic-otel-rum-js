/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {generateUUID} from '../../lib/session/id.js';
import {
    SessionLogAttributesProcessor,
    SessionLogSequenceProcessor,
    SessionSpanProcessor,
} from '../../lib/session/processors.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

test('SessionSpanProcessor - should add session attributes', () => {
    const id = generateUUID();
    const sampled = true;
    const session = {id, sampled, samplingRate: 1};
    const attrs = {
        'session.id': id,
        'session.sampling_rate': 1,
        'browser.tab.id': generateUUID(),
        'session.sequence': 7,
    };
    const managerMock = {
        getSession: mock.fn(() => session),
        getTabId: mock.fn(() => attrs['browser.tab.id']),
        nextSequence: mock.fn(() => 7),
    };
    const processor = new SessionSpanProcessor({
        // @ts-expect-error -- using a mock
        manager: managerMock,
    });
    const spanMock = {
        attributes: undefined,
        setAttributes: mock.fn((attrs) => {
            spanMock.attributes = attrs;
        }),
    };
    const ctx = {};

    // @ts-expect-error -- we do not need a full span here
    processor.onStart(spanMock, ctx);
    assert.strictEqual(managerMock.getSession.mock.callCount(), 1);
    assert.strictEqual(managerMock.getTabId.mock.callCount(), 1);
    assert.deepStrictEqual(managerMock.nextSequence.mock.calls[0].arguments, [
        id,
    ]);
    assert.strictEqual(spanMock.setAttributes.mock.callCount(), 1);
    assert.deepStrictEqual(spanMock.setAttributes.mock.calls[0].arguments, [
        attrs,
    ]);

    mock.reset();
});

test('SessionLogAttributesProcessor - should add session attributes without sequence', () => {
    const id = generateUUID();
    const sampled = true;
    const session = {id, sampled, samplingRate: 1};
    const tabId = generateUUID();
    const managerMock = {
        getSession: mock.fn(() => session),
        getTabId: mock.fn(() => tabId),
        nextSequence: mock.fn(() => 7),
    };
    const processor = new SessionLogAttributesProcessor({
        // @ts-expect-error -- using a mock
        manager: managerMock,
    });
    const logRecordMock = {
        setAttributes: mock.fn(() => undefined),
    };

    // @ts-expect-error -- minimal log record
    processor.onEmit(logRecordMock, {});
    assert.strictEqual(managerMock.getSession.mock.callCount(), 1);
    assert.strictEqual(managerMock.getTabId.mock.callCount(), 1);
    assert.strictEqual(managerMock.nextSequence.mock.callCount(), 0);
    assert.deepStrictEqual(
        logRecordMock.setAttributes.mock.calls[0].arguments,
        [
            {
                'session.id': id,
                'session.sampling_rate': 1,
                'browser.tab.id': tabId,
            },
        ]
    );

    mock.reset();
});

test('SessionLogSequenceProcessor - should add session.sequence', () => {
    const id = 'session-replay';
    const session = {id, sampled: true, samplingRate: 1};
    const managerMock = {
        getSession: mock.fn(() => session),
        getTabId: mock.fn(() => 'tab-replay'),
        nextSequence: mock.fn(() => 7),
    };
    const processor = new SessionLogSequenceProcessor({
        // @ts-expect-error -- using a mock
        manager: managerMock,
    });
    const logRecordMock = {setAttributes: mock.fn(() => undefined)};

    // @ts-expect-error -- minimal log record
    processor.onEmit(logRecordMock, {});
    assert.strictEqual(managerMock.nextSequence.mock.callCount(), 1);
    assert.deepStrictEqual(managerMock.nextSequence.mock.calls[0].arguments, [
        id,
    ]);
    assert.deepStrictEqual(
        logRecordMock.setAttributes.mock.calls[0].arguments,
        [{'session.sequence': 7}]
    );

    mock.reset();
});

test('SessionLogSequenceProcessor - should skip nextSequence without a session', () => {
    const managerMock = {
        getSession: mock.fn(() => undefined),
        getTabId: mock.fn(() => 'tab'),
        nextSequence: mock.fn(() => 1),
    };
    const processor = new SessionLogSequenceProcessor({
        // @ts-expect-error -- using a mock
        manager: managerMock,
    });
    const logRecordMock = {setAttributes: mock.fn(() => undefined)};

    // @ts-expect-error -- minimal log record
    processor.onEmit(logRecordMock, {});
    assert.strictEqual(managerMock.nextSequence.mock.callCount(), 0);
    assert.strictEqual(logRecordMock.setAttributes.mock.callCount(), 0);

    mock.reset();
});

test('SessionLogAttributesProcessor - should stamp tab id without a session', () => {
    const managerMock = {
        getSession: mock.fn(() => undefined),
        getTabId: mock.fn(() => 'tab'),
        nextSequence: mock.fn(() => 1),
    };
    const processor = new SessionLogAttributesProcessor({
        // @ts-expect-error -- using a mock
        manager: managerMock,
    });
    const logRecordMock = {setAttributes: mock.fn(() => undefined)};

    // @ts-expect-error -- minimal log record
    processor.onEmit(logRecordMock, {});
    assert.strictEqual(managerMock.nextSequence.mock.callCount(), 0);
    assert.deepStrictEqual(
        logRecordMock.setAttributes.mock.calls[0].arguments,
        [{'browser.tab.id': 'tab'}]
    );

    mock.reset();
});
