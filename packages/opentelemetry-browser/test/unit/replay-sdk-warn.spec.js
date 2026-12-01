/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {diag, DiagLogLevel} from '@opentelemetry/api';

import {
    REPLAY_REQUIRES_BUNDLE_MSG,
    resolveReplayConfig,
    normalizeReplayConfig,
} from '../../lib/replay/config.js';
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

test('resolveReplayConfig warns and disables when enabled without factory', () => {
    const warnings = captureWarnings(() => {
        const config = resolveReplayConfig({enabled: true}, undefined);
        assert.strictEqual(config.enabled, false);
    });
    assert.deepEqual(warnings, [REPLAY_REQUIRES_BUNDLE_MSG]);
});

test('resolveReplayConfig leaves enabled when factory is present', () => {
    const warnings = captureWarnings(() => {
        const config = resolveReplayConfig({enabled: true}, () => ({
            start() {},
            stop() {},
        }));
        assert.strictEqual(config.enabled, true);
    });
    assert.strictEqual(warnings.length, 0);
});

test('resolveReplayConfig does not warn when replay is disabled', () => {
    const warnings = captureWarnings(() => {
        const config = resolveReplayConfig({enabled: false}, undefined);
        assert.strictEqual(config.enabled, false);
    });
    assert.strictEqual(warnings.length, 0);
});

test('resolveReplayConfig never invokes recorderFactory', () => {
    let calls = 0;
    const recorderFactory = () => {
        calls += 1;
        return {
            start() {},
            stop() {},
        };
    };
    resolveReplayConfig({enabled: false}, recorderFactory);
    resolveReplayConfig({enabled: true}, recorderFactory);
    assert.strictEqual(calls, 0);
});

test('core entry policy leaves raw normalization unchanged until finalize', () => {
    const finalized = resolveReplayConfig({enabled: true}, undefined);
    assert.strictEqual(normalizeReplayConfig({enabled: true}).enabled, true);
    assert.strictEqual(finalized.enabled, false);
});
