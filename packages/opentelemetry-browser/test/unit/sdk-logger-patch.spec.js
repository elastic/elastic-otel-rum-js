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

/**
 * @param {import('node:test').Mock<() => undefined>} innerEmit
 * @returns {import('@opentelemetry/api').LoggerProvider}
 */
function mockLoggerProvider(innerEmit) {
    return {
        getLogger() {
            return {emit: innerEmit, enabled: () => true};
        },
    };
}

// @ts-ignore
test('patchLoggerEmit - restores getLogger on teardown', (t) => {
    const provider = mockLoggerProvider(mock.fn(() => undefined));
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
    const innerEmit = mock.fn(() => undefined);
    const provider = mockLoggerProvider(innerEmit);

    const restore = patchLoggerEmit(
        provider,
        createSdkLogSampler([{shouldSample: () => false}])
    );
    t.after(() => {
        restore();
        mock.reset();
    });

    const logger = provider.getLogger('test-scope');
    assert.strictEqual(logger.enabled({eventName: 'blocked'}), false);
    logger.emit({eventName: 'blocked'});

    assert.strictEqual(innerEmit.mock.callCount(), 0);
});

// @ts-ignore
test('patchLoggerEmit - forwards emit when the sampler accepts', (t) => {
    const innerEmit = mock.fn(() => undefined);
    const provider = mockLoggerProvider(innerEmit);

    const restore = patchLoggerEmit(
        provider,
        createSdkLogSampler([{shouldSample: () => true}])
    );
    t.after(() => {
        restore();
        mock.reset();
    });

    const logger = provider.getLogger('test-scope');
    logger.emit({eventName: 'allowed'});

    assert.strictEqual(logger.enabled({eventName: 'allowed'}), true);
    assert.strictEqual(innerEmit.mock.callCount(), 1);
});

// @ts-ignore
test('patchLoggerEmit - does not call emit when enabled is checked first', (t) => {
    const innerEmit = mock.fn(() => undefined);
    const provider = mockLoggerProvider(innerEmit);

    const restore = patchLoggerEmit(
        provider,
        createSdkLogSampler([{shouldSample: () => false}])
    );
    t.after(() => {
        restore();
        mock.reset();
    });

    const logger = provider.getLogger('test-scope');
    if (logger.enabled({eventName: 'blocked'})) {
        logger.emit({eventName: 'blocked'});
    }

    assert.strictEqual(innerEmit.mock.callCount(), 0);
});

// @ts-ignore
test('patchLoggerEmit - patches the given provider when it is not the global one', (t) => {
    const globalEmit = mock.fn(() => undefined);
    const edotEmit = mock.fn(() => undefined);
    const globalProvider = mockLoggerProvider(globalEmit);
    const edotProvider = mockLoggerProvider(edotEmit);

    assert.notStrictEqual(edotProvider, logs.getLoggerProvider());

    const restoreGlobal = patchLoggerEmit(
        globalProvider,
        createSdkLogSampler([{shouldSample: () => false}])
    );
    const restoreEdot = patchLoggerEmit(
        edotProvider,
        createSdkLogSampler([{shouldSample: () => true}])
    );
    t.after(() => {
        restoreGlobal();
        restoreEdot();
        mock.reset();
    });

    edotProvider.getLogger('edot').emit({eventName: 'allowed'});
    globalProvider.getLogger('foreign').emit({eventName: 'blocked'});

    assert.strictEqual(edotEmit.mock.callCount(), 1);
    assert.strictEqual(globalEmit.mock.callCount(), 0);
});
