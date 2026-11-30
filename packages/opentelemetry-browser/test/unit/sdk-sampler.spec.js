/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {createSdkSampler} from '../../lib/sdk/sampler.js';

const NOT_RECORD = 0;
const RECORD = 1;
const RECORD_AND_SAMPLED = 2;

/**
 * @param {number} decision
 * @returns {import('@opentelemetry/sdk-trace').Sampler}
 */
function createSamplerMock(decision = RECORD_AND_SAMPLED) {
    return {
        shouldSample: mock.fn(() => ({decision})),
    };
}

const SpanKind = 0;
const ctx = {};
const sampleArgs = [ctx, 'trace-id', 'span-name', SpanKind, {k: 'v'}, []];

test('createSdkSampler - samples when the samplers list is empty', () => {
    const composite = createSdkSampler([]);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD_AND_SAMPLED);
    mock.reset();
});

test('createSdkSampler - samples when every child returns record and sampled', () => {
    const samplers = [
        createSamplerMock(RECORD_AND_SAMPLED),
        createSamplerMock(RECORD_AND_SAMPLED),
    ];
    const composite = createSdkSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD_AND_SAMPLED);
    for (const s of samplers) {
        assert.strictEqual(s.shouldSample.mock.callCount(), 1);
    }

    mock.reset();
});

test('createSdkSampler - samples when children return non-not-record decisions', () => {
    const samplers = [createSamplerMock(RECORD), createSamplerMock(RECORD)];
    const composite = createSdkSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD_AND_SAMPLED);
    mock.reset();
});

test('createSdkSampler - does not sample when any child returns not record', () => {
    const samplers = [
        createSamplerMock(RECORD_AND_SAMPLED),
        createSamplerMock(NOT_RECORD),
        createSamplerMock(RECORD_AND_SAMPLED),
    ];
    const composite = createSdkSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, NOT_RECORD);
    assert.strictEqual(samplers[0].shouldSample.mock.callCount(), 1);
    assert.strictEqual(samplers[1].shouldSample.mock.callCount(), 1);
    assert.strictEqual(
        samplers[2].shouldSample.mock.callCount(),
        0,
        'stops after the first not record decision'
    );

    mock.reset();
});

test('createSdkSampler - forwards shouldSample arguments to each child', () => {
    const samplers = [createSamplerMock(), createSamplerMock()];
    const composite = createSdkSampler(samplers);
    const [context, traceId, spanName, spanKind, attributes, links] =
        sampleArgs;

    // @ts-expect-error -- partial args for testing
    composite.shouldSample(
        context,
        traceId,
        spanName,
        spanKind,
        attributes,
        links
    );

    for (const s of samplers) {
        assert.deepStrictEqual(s.shouldSample.mock.calls[0].arguments, [
            context,
            traceId,
            spanName,
            spanKind,
            attributes,
            links,
        ]);
    }

    mock.reset();
});

test('createSdkSampler - uses the live samplers array reference', () => {
    /** @type {import('@opentelemetry/sdk-trace').Sampler[]} */
    const samplers = [];
    const composite = createSdkSampler(samplers);
    const added = createSamplerMock(NOT_RECORD);
    samplers.push(added);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, NOT_RECORD);
    assert.strictEqual(added.shouldSample.mock.callCount(), 1);

    mock.reset();
});
