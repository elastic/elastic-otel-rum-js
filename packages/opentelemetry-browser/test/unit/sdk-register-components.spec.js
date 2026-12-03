/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {registerSdkComponents} from '../../lib/sdk/register-components.js';

test('registerSdkComponents - registers trace and log samplers and processors', () => {
    const traceSampler = {shouldSample: mock.fn(() => ({decision: 2}))};
    const spanProcessor = {onStart: mock.fn(), onEnd: mock.fn()};
    const logSampler = {shouldSample: mock.fn(() => true)};
    const logProcessor = {onEmit: mock.fn()};

    // @ts-expect-error - using mocks
    const traceSamplers = [];
    // @ts-expect-error - using mocks
    const spanProcessors = [];
    // @ts-expect-error - using mocks
    const logSamplers = [];
    // @ts-expect-error - using mocks
    const logProcessors = [];

    registerSdkComponents(
        {
            // @ts-expect-error - using mocks
            traces: {sampler: traceSampler, processors: [spanProcessor]},
            // @ts-expect-error - using mocks
            logs: {sampler: logSampler, processors: [logProcessor]},
        },
        // @ts-expect-error - using mocks
        {traceSamplers, spanProcessors, logSamplers, logProcessors}
    );

    assert.strictEqual(traceSamplers.length, 1);
    assert.strictEqual(spanProcessors.length, 1);
    assert.strictEqual(logSamplers.length, 1);
    assert.strictEqual(logProcessors.length, 1);

    mock.reset();
});

test('registerSdkComponents - ignores missing signal sections', () => {
    registerSdkComponents(
        {},
        {
            traceSamplers: [],
            spanProcessors: [],
            logSamplers: [],
            logProcessors: [],
        }
    );
});
