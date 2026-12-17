/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {diag, DiagLogLevel} from '@opentelemetry/api';

import {
    defaultReplayPrivacy,
    normalizeReplayConfig,
} from '../../lib/replay/config.js';
import {resolveRrwebRecordOptions} from '../../lib/replay/privacy.js';

test('normalizeReplayConfig defaults', () => {
    assert.deepStrictEqual(normalizeReplayConfig(undefined), {
        enabled: false,
        sampleRate: 0,
        errorSampleRate: 0,
        privacy: defaultReplayPrivacy(),
        exportsWithoutSession: false,
    });
    assert.deepStrictEqual(normalizeReplayConfig(null), {
        enabled: false,
        sampleRate: 0,
        errorSampleRate: 0,
        privacy: defaultReplayPrivacy(),
        exportsWithoutSession: false,
    });
});

test('normalizeReplayConfig invalid top-level type', () => {
    assert.deepStrictEqual(normalizeReplayConfig('on'), {
        enabled: false,
        sampleRate: 0,
        errorSampleRate: 0,
        privacy: defaultReplayPrivacy(),
        exportsWithoutSession: false,
    });
});

test('normalizeReplayConfig enabled and privacy', () => {
    assert.deepStrictEqual(
        normalizeReplayConfig({
            enabled: true,
            privacy: {
                maskAllInputs: false,
                maskTextSelector: '.secret',
                blockSelector: '.card',
                blockClass: 'no-replay',
                ignoreClass: 'rr-ignore',
                maskInputOptions: {password: true},
            },
        }),
        {
            enabled: true,
            sampleRate: 0,
            errorSampleRate: 0,
            privacy: {
                maskAllInputs: false,
                maskTextSelector: ['.secret'],
                blockSelector: ['.card'],
                blockClass: 'no-replay',
                ignoreClass: 'rr-ignore',
                maskInputOptions: {password: true},
            },
            exportsWithoutSession: false,
        }
    );
});

test('normalizeReplayConfig sample rates clamp and round', () => {
    const normalized = normalizeReplayConfig({
        sampleRate: 1.5,
        errorSampleRate: 0.123456789,
    });
    assert.strictEqual(normalized.sampleRate, 1);
    assert.strictEqual(normalized.errorSampleRate, 0.1235);
});

/** @param {() => void} fn */
function captureWarnings(fn) {
    /** @type {string[]} */
    const warnings = [];
    diag.setLogger(
        {
            warn: (msg) => warnings.push(String(msg)),
            error() {},
            info() {},
            debug() {},
            verbose() {},
        },
        {logLevel: DiagLogLevel.WARN}
    );
    try {
        fn();
    } finally {
        diag.disable();
    }
    return warnings;
}

test('normalizeReplayConfig warns when sample rates are explicitly set', () => {
    const warnings = captureWarnings(() => {
        const config = normalizeReplayConfig({
            enabled: true,
            sampleRate: 0.01,
        });
        assert.strictEqual(config.sampleRate, 0.01);
    });
    assert.deepEqual(warnings, [
        '"replay.sampleRate" is not applied yet; replay follows session sampling only.',
    ]);
});

test('normalizeReplayConfig warns for each reserved sample rate field', () => {
    const warnings = captureWarnings(() =>
        normalizeReplayConfig({sampleRate: 0, errorSampleRate: 0})
    );
    assert.deepEqual(warnings, [
        '"replay.sampleRate" is not applied yet; replay follows session sampling only.',
        '"replay.errorSampleRate" is not applied yet; replay follows session sampling only.',
    ]);
});

test('normalizeReplayConfig invalid fields fall back', () => {
    const normalized = normalizeReplayConfig({
        enabled: 'yes',
        sampleRate: NaN,
        errorSampleRate: 'high',
        privacy: {
            maskAllInputs: 'true',
            maskTextSelector: '',
            maskInputOptions: ['password'],
        },
    });
    assert.strictEqual(normalized.enabled, false);
    assert.strictEqual(normalized.sampleRate, 0);
    assert.strictEqual(normalized.errorSampleRate, 0);
    assert.strictEqual(normalized.privacy.maskAllInputs, true);
    assert.strictEqual(normalized.privacy.maskTextSelector, undefined);
    assert.strictEqual(normalized.privacy.maskInputOptions, undefined);
});

test('resolveRrwebRecordOptions merges data-attribute selectors', () => {
    const privacy = normalizeReplayConfig({
        privacy: {maskTextSelector: '.name', blockSelector: '.pay'},
    }).privacy;
    assert.deepStrictEqual(resolveRrwebRecordOptions(privacy), {
        maskAllInputs: true,
        maskTextSelector: '[data-elastic-replay="mask"], .name',
        blockSelector: '[data-elastic-replay="block"], .pay',
        ignoreSelector: '[data-elastic-replay="ignore"]',
    });
});

test('resolveRrwebRecordOptions passes blockClass and ignoreClass', () => {
    const privacy = normalizeReplayConfig({
        privacy: {
            blockClass: 'blocked',
            ignoreClass: 'ignored',
            maskInputOptions: {tel: true},
        },
    }).privacy;
    assert.deepStrictEqual(resolveRrwebRecordOptions(privacy), {
        maskAllInputs: true,
        maskTextSelector: '[data-elastic-replay="mask"]',
        blockSelector: '[data-elastic-replay="block"]',
        ignoreSelector: '[data-elastic-replay="ignore"]',
        blockClass: 'blocked',
        ignoreClass: 'ignored',
        maskInputOptions: {tel: true},
    });
});

test('resolveRrwebRecordOptions defaults password masking when maskAllInputs is false', () => {
    const privacy = normalizeReplayConfig({
        privacy: {
            maskAllInputs: false,
            maskInputOptions: {email: true},
        },
    }).privacy;
    assert.deepStrictEqual(
        resolveRrwebRecordOptions(privacy).maskInputOptions,
        {password: true, email: true}
    );
});

test('resolveRrwebRecordOptions allows overriding password mask when maskAllInputs is false', () => {
    const privacy = normalizeReplayConfig({
        privacy: {
            maskAllInputs: false,
            maskInputOptions: {password: false, email: true},
        },
    }).privacy;
    assert.deepStrictEqual(
        resolveRrwebRecordOptions(privacy).maskInputOptions,
        {password: false, email: true}
    );
});

/**
 * @param {import('node:test').TestContext} t
 */
function stubDocumentQuerySelector(t) {
    const original = globalThis.document;
    globalThis.document = {
        // @ts-expect-error - minimal DOM stub for selector validation
        createDocumentFragment() {
            return {
                /** @param {string} selector */
                querySelector(selector) {
                    if (
                        selector.includes('[broken') ||
                        selector === '###' ||
                        selector === '##' ||
                        selector.startsWith(':::')
                    ) {
                        throw new Error('invalid selector');
                    }
                    return null;
                },
            };
        },
    };
    t.after(() => {
        globalThis.document = original;
    });
}

test('resolveRrwebRecordOptions drops invalid selector parts', (t) => {
    stubDocumentQuerySelector(t);
    const privacy = normalizeReplayConfig({
        privacy: {
            maskTextSelector: ['.name', '[broken'],
            blockSelector: ['.pay', '[broken'],
        },
    }).privacy;
    assert.deepStrictEqual(resolveRrwebRecordOptions(privacy), {
        maskAllInputs: true,
        maskTextSelector: '[data-elastic-replay="mask"], .name',
        blockSelector: '[data-elastic-replay="block"], .pay',
        ignoreSelector: '[data-elastic-replay="ignore"]',
    });
});

test('resolveRrwebRecordOptions validates each selector in a list', (t) => {
    stubDocumentQuerySelector(t);
    const privacy = normalizeReplayConfig({
        privacy: {
            maskTextSelector: ['[data-x="a,b"]', '.secret-c', ':::bad'],
            blockSelector: [':is(.secret-a, .secret-b)', ':::bad'],
        },
    }).privacy;
    assert.strictEqual(
        resolveRrwebRecordOptions(privacy).maskTextSelector,
        '[data-elastic-replay="mask"], [data-x="a,b"], .secret-c'
    );
    assert.strictEqual(
        resolveRrwebRecordOptions(privacy).blockSelector,
        '[data-elastic-replay="block"], :is(.secret-a, .secret-b)'
    );
});

test('normalizeReplayConfig coerces a single selector string to an array', () => {
    const normalized = normalizeReplayConfig({
        privacy: {maskTextSelector: '.one', blockSelector: '.two'},
    });
    assert.deepStrictEqual(normalized.privacy.maskTextSelector, ['.one']);
    assert.deepStrictEqual(normalized.privacy.blockSelector, ['.two']);
});

test('resolveRrwebRecordOptions keeps builtin when configured selector is invalid', (t) => {
    stubDocumentQuerySelector(t);
    const privacy = normalizeReplayConfig({
        privacy: {blockSelector: ['###']},
    }).privacy;
    assert.strictEqual(
        resolveRrwebRecordOptions(privacy).blockSelector,
        '[data-elastic-replay="block"]'
    );
});
