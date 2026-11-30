/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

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
    });
    assert.deepStrictEqual(normalizeReplayConfig(null), {
        enabled: false,
        sampleRate: 0,
        errorSampleRate: 0,
        privacy: defaultReplayPrivacy(),
    });
});

test('normalizeReplayConfig invalid top-level type', () => {
    assert.deepStrictEqual(normalizeReplayConfig('on'), {
        enabled: false,
        sampleRate: 0,
        errorSampleRate: 0,
        privacy: defaultReplayPrivacy(),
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
                maskTextSelector: '.secret',
                blockSelector: '.card',
                blockClass: 'no-replay',
                ignoreClass: 'rr-ignore',
                maskInputOptions: {password: true},
            },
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
        maskTextSelector: '.name, [data-elastic-replay="mask"]',
        blockSelector: '.pay, [data-elastic-replay="block"]',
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
