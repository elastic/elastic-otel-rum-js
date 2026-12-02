/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {shouldExportSessionTelemetry} from '../../lib/session/telemetry.js';

test('shouldExportSessionTelemetry - exports when the session is sampled', () => {
    const manager = {
        getSession: mock.fn(() => ({sampled: true})),
        exportsWithoutSession: mock.fn(() => false),
    };
    // @ts-expect-error - using a mock
    assert.strictEqual(shouldExportSessionTelemetry(manager), true);
    mock.reset();
});

test('shouldExportSessionTelemetry - does not export when the session is not sampled', () => {
    const manager = {
        getSession: mock.fn(() => ({sampled: false})),
        exportsWithoutSession: mock.fn(() => true),
    };
    // @ts-expect-error - using a mock
    assert.strictEqual(shouldExportSessionTelemetry(manager), false);
    mock.reset();
});

test('shouldExportSessionTelemetry - uses exportsWithoutSession when there is no active session', () => {
    const manager = {
        getSession: mock.fn(() => undefined),
        exportsWithoutSession: mock.fn(() => true),
    };
    // @ts-expect-error - using a mock
    assert.strictEqual(shouldExportSessionTelemetry(manager), true);
    assert.strictEqual(manager.exportsWithoutSession.mock.callCount(), 1);
    mock.reset();
});
