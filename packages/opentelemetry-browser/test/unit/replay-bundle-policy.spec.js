/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {diag, DiagLogLevel} from '@opentelemetry/api';

import {
    REPLAY_REQUIRES_BUNDLE_MSG,
    shouldEnableReplayLogsPipeline,
} from '../../lib/replay/config.js';
import {buildLoggerProviderProcessors} from '../../lib/sdk/logs-pipeline.js';
import {SessionLogAttributesProcessor} from '../../lib/session/processors.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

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

test('shouldEnableReplayLogsPipeline - warns and returns false without replay feature', () => {
    const warnings = captureWarnings(() => {
        assert.strictEqual(
            shouldEnableReplayLogsPipeline({enabled: true}, false),
            false
        );
    });
    assert.deepEqual(warnings, [REPLAY_REQUIRES_BUNDLE_MSG]);
});

test('shouldEnableReplayLogsPipeline - enables route with replay feature in browser', () => {
    const warnings = captureWarnings(() => {
        assert.strictEqual(
            shouldEnableReplayLogsPipeline({enabled: true}, true),
            true
        );
    });
    assert.strictEqual(warnings.length, 0);
});

test('shouldEnableReplayLogsPipeline - does not warn when replay is disabled', () => {
    const warnings = captureWarnings(() => {
        assert.strictEqual(
            shouldEnableReplayLogsPipeline({enabled: false}, false),
            false
        );
        assert.strictEqual(
            shouldEnableReplayLogsPipeline(undefined, false),
            false
        );
    });
    assert.strictEqual(warnings.length, 0);
});

test('shouldEnableReplayLogsPipeline - core entry leaves replay pipeline off', () => {
    const warnings = captureWarnings(() => {
        const includeReplayRoute = shouldEnableReplayLogsPipeline(
            {enabled: true},
            false
        );
        const processors = buildLoggerProviderProcessors({
            logProcessors: [
                new SessionLogAttributesProcessor({
                    manager: /** @type {any} */ ({}),
                }),
            ],
            logsUrl: 'http://localhost:4318/v1/logs',
            exportHeaders: undefined,
            includeReplayRoute,
        });
        assert.strictEqual(processors.length, 1);
    });
    assert.deepEqual(warnings, [REPLAY_REQUIRES_BUNDLE_MSG]);
});
