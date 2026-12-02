/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {
    createSdkLogSampler,
    createSdkTraceSampler,
} from '../../lib/sdk/sampler.js';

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

test('createSdkTraceSampler - samples when the samplers list is empty', () => {
    const composite = createSdkTraceSampler([]);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD_AND_SAMPLED);
    mock.reset();
});

test('createSdkTraceSampler - samples when every child returns record and sampled', () => {
    const samplers = [
        createSamplerMock(RECORD_AND_SAMPLED),
        createSamplerMock(RECORD_AND_SAMPLED),
    ];
    const composite = createSdkTraceSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD_AND_SAMPLED);
    for (const s of samplers) {
        assert.strictEqual(s.shouldSample.mock.callCount(), 1);
    }

    mock.reset();
});

test('createSdkTraceSampler - samples when children return non-not-record decisions', () => {
    const samplers = [createSamplerMock(RECORD), createSamplerMock(RECORD)];
    const composite = createSdkTraceSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD);
    mock.reset();
});

test('createSdkTraceSampler - uses the strictest accepting decision', () => {
    const samplers = [
        createSamplerMock(RECORD_AND_SAMPLED),
        createSamplerMock(RECORD),
    ];
    const composite = createSdkTraceSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD);
    mock.reset();
});

test('createSdkTraceSampler - merges attributes from accepting children', () => {
    const samplers = [
        {
            shouldSample: mock.fn(() => ({
                decision: RECORD_AND_SAMPLED,
                attributes: {'feature.a': '1'},
            })),
        },
        {
            shouldSample: mock.fn(() => ({
                decision: RECORD_AND_SAMPLED,
                attributes: {'feature.b': '2'},
            })),
        },
    ];
    const composite = createSdkTraceSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, RECORD_AND_SAMPLED);
    assert.deepStrictEqual(result.attributes, {
        'feature.a': '1',
        'feature.b': '2',
    });
    mock.reset();
});

test('createSdkTraceSampler - returns the child result when it does not record', () => {
    const childResult = {
        decision: NOT_RECORD,
        attributes: {'rejected.by': 'session'},
    };
    const samplers = [
        {
            shouldSample: mock.fn(() => childResult),
        },
    ];
    const composite = createSdkTraceSampler(samplers);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result, childResult);
    mock.reset();
});

test('createSdkTraceSampler - does not sample when any child returns not record', () => {
    const samplers = [
        createSamplerMock(RECORD_AND_SAMPLED),
        createSamplerMock(NOT_RECORD),
        createSamplerMock(RECORD_AND_SAMPLED),
    ];
    const composite = createSdkTraceSampler(samplers);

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

test('createSdkTraceSampler - forwards shouldSample arguments to each child', () => {
    const samplers = [createSamplerMock(), createSamplerMock()];
    const composite = createSdkTraceSampler(samplers);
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

test('createSdkTraceSampler - uses the live samplers array reference', () => {
    /** @type {import('@opentelemetry/sdk-trace').Sampler[]} */
    const samplers = [];
    const composite = createSdkTraceSampler(samplers);
    const added = createSamplerMock(NOT_RECORD);
    samplers.push(added);

    // @ts-expect-error -- partial args for testing
    const result = composite.shouldSample(...sampleArgs);

    assert.strictEqual(result.decision, NOT_RECORD);
    assert.strictEqual(added.shouldSample.mock.callCount(), 1);

    mock.reset();
});

/** @type {import('@opentelemetry/api').LogRecord} */
const sampleLogRecord = {
    eventName: 'test.event',
    attributes: {k: 'v'},
};

/**
 * @param {boolean} sampled
 * @returns {import('../../lib/sdk/sampler.js').LogSampler}
 */
function createLogSamplerMock(sampled = true) {
    return {
        shouldSample: mock.fn(() => sampled),
    };
}

test('createSdkLogSampler - samples when the samplers list is empty', () => {
    const composite = createSdkLogSampler([]);

    assert.strictEqual(composite.shouldSample(sampleLogRecord), true);
    mock.reset();
});

test('createSdkLogSampler - samples when every child returns true', () => {
    const samplers = [createLogSamplerMock(true), createLogSamplerMock(true)];
    const composite = createSdkLogSampler(samplers);

    assert.strictEqual(composite.shouldSample(sampleLogRecord), true);
    for (const s of samplers) {
        assert.strictEqual(s.shouldSample.mock.callCount(), 1);
    }

    mock.reset();
});

test('createSdkLogSampler - does not sample when any child returns false', () => {
    const samplers = [
        createLogSamplerMock(true),
        createLogSamplerMock(false),
        createLogSamplerMock(true),
    ];
    const composite = createSdkLogSampler(samplers);

    assert.strictEqual(composite.shouldSample(sampleLogRecord), false);
    assert.strictEqual(samplers[0].shouldSample.mock.callCount(), 1);
    assert.strictEqual(samplers[1].shouldSample.mock.callCount(), 1);
    assert.strictEqual(
        samplers[2].shouldSample.mock.callCount(),
        0,
        'stops after the first false decision'
    );

    mock.reset();
});

test('createSdkLogSampler - forwards shouldSample arguments to each child', () => {
    const samplers = [createLogSamplerMock(), createLogSamplerMock()];
    const composite = createSdkLogSampler(samplers);

    composite.shouldSample(sampleLogRecord);

    for (const s of samplers) {
        assert.deepStrictEqual(s.shouldSample.mock.calls[0].arguments, [
            sampleLogRecord,
        ]);
    }

    mock.reset();
});

test('createSdkLogSampler - uses the live samplers array reference', () => {
    /** @type {import('../../lib/sdk/sampler.js').LogSampler[]} */
    const samplers = [];
    const composite = createSdkLogSampler(samplers);
    const added = createLogSamplerMock(false);
    samplers.push(added);

    assert.strictEqual(composite.shouldSample(sampleLogRecord), false);
    assert.strictEqual(added.shouldSample.mock.callCount(), 1);

    mock.reset();
});
