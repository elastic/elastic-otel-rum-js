/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {buildLoggerProviderProcessors} from '../../lib/sdk/logs-pipeline.js';
import {SessionLogAttributesProcessor} from '../../lib/session/processors.js';

test('buildLoggerProviderProcessors - adds replay route when requested', () => {
    const manager = /** @type {any} */ ({
        getSession: () => undefined,
        getTabId: () => 'tab-1',
        exportsWithoutSession: () => false,
    });
    const sessionAttribs = new SessionLogAttributesProcessor({manager});

    const withoutReplay = buildLoggerProviderProcessors({
        logProcessors: [sessionAttribs],
        logsUrl: 'http://localhost:4318/v1/logs',
        exportHeaders: undefined,
        includeReplayRoute: false,
    });
    assert.strictEqual(withoutReplay.length, 1);

    const withReplay = buildLoggerProviderProcessors({
        logProcessors: [sessionAttribs],
        logsUrl: 'http://localhost:4318/v1/logs',
        exportHeaders: undefined,
        includeReplayRoute: true,
    });
    assert.strictEqual(withReplay.length, 2);
});

test('buildLoggerProviderProcessors - replay route omits session processor when missing', () => {
    const withoutReplay = buildLoggerProviderProcessors({
        logProcessors: [],
        logsUrl: 'http://localhost:4318/v1/logs',
        exportHeaders: undefined,
        includeReplayRoute: true,
    });
    assert.strictEqual(withoutReplay.length, 1);
});
