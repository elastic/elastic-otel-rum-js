/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

// @ts-ignore
import assert from 'node:assert';
// @ts-ignore
import {mock, test} from 'node:test';

import {logs} from '@opentelemetry/api';

import {patchLoggerEmit} from '../../lib/sdk/logger-patch.js';
import {createSdkLogSampler} from '../../lib/sdk/sampler.js';

// @ts-ignore
test('patchLoggerEmit - restores getLogger on teardown', (t) => {
    const provider = logs.getLoggerProvider();
    const originalGetLogger = provider.getLogger;
    const restore = patchLoggerEmit(
        provider,
        createSdkLogSampler([{shouldSample: () => true}])
    );
    t.after(() => restore());

    assert.notStrictEqual(provider.getLogger, originalGetLogger);
    restore();
    assert.strictEqual(provider.getLogger, originalGetLogger);
});

// @ts-ignore
test('patchLoggerEmit - does not forward emit when the sampler rejects', (t) => {
    const provider = logs.getLoggerProvider();
    const innerEmit = mock.fn(() => undefined);
    const underlyingGetLogger = provider.getLogger;
    // @ts-ignore
    provider.getLogger = function () {
        return {emit: innerEmit, enabled: () => true};
    };

    const restore = patchLoggerEmit(
        provider,
        createSdkLogSampler([{shouldSample: () => false}])
    );
    t.after(() => {
        restore();
        provider.getLogger = underlyingGetLogger;
    });

    const logger = logs.getLogger('test-scope');
    assert.strictEqual(logger.enabled({eventName: 'blocked'}), false);
    logger.emit({eventName: 'blocked'});

    assert.strictEqual(innerEmit.mock.callCount(), 0);
    mock.reset();
});

// @ts-ignore
test('patchLoggerEmit - forwards emit when the sampler accepts', (t) => {
    const provider = logs.getLoggerProvider();
    const innerEmit = mock.fn(() => undefined);
    const underlyingGetLogger = provider.getLogger;
    // @ts-ignore
    provider.getLogger = function () {
        return {emit: innerEmit, enabled: () => true};
    };

    const restore = patchLoggerEmit(
        provider,
        createSdkLogSampler([{shouldSample: () => true}])
    );
    t.after(() => {
        restore();
        provider.getLogger = underlyingGetLogger;
    });

    const logger = logs.getLogger('test-scope');
    logger.emit({eventName: 'allowed'});

    assert.strictEqual(logger.enabled({eventName: 'allowed'}), true);
    assert.strictEqual(innerEmit.mock.callCount(), 1);
    mock.reset();
});

// @ts-ignore
test('patchLoggerEmit - does not call emit when enabled is checked first', (t) => {
    const provider = logs.getLoggerProvider();
    const innerEmit = mock.fn(() => undefined);
    const underlyingGetLogger = provider.getLogger;
    // @ts-ignore
    provider.getLogger = function () {
        return {emit: innerEmit, enabled: () => true};
    };

    const restore = patchLoggerEmit(
        provider,
        createSdkLogSampler([{shouldSample: () => false}])
    );
    t.after(() => {
        restore();
        provider.getLogger = underlyingGetLogger;
    });

    const logger = logs.getLogger('test-scope');
    if (logger.enabled({eventName: 'blocked'})) {
        logger.emit({eventName: 'blocked'});
    }

    assert.strictEqual(innerEmit.mock.callCount(), 0);
    mock.reset();
});
