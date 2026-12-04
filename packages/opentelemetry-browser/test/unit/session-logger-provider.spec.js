/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {patchLoggerProviderForSessionSampling} from '../../lib/session/logger-provider.js';

test('patchLoggerProviderForSessionSampling reflects session sampling', () => {
    const logger = {
        enabled: undefined,
        emit() {},
    };
    const getLogger = mock.fn(() => logger);
    const provider = {getLogger};
    const manager = {
        getSession: mock.fn(() => ({
            id: 's-1',
            sampled: false,
            samplingRate: 1,
        })),
        exportsWithoutSession: mock.fn(() => true),
    };

    patchLoggerProviderForSessionSampling(
        provider,
        /** @type {any} */ (manager)
    );
    assert.strictEqual(getLogger.mock.callCount(), 0);

    const got = provider.getLogger('scope', '1.0.0');
    assert.strictEqual(got, logger);
    assert.strictEqual(getLogger.mock.callCount(), 1);
    assert.strictEqual(logger.enabled(), false);

    manager.getSession.mock.mockImplementation(() => ({
        id: 's-1',
        sampled: true,
        samplingRate: 1,
    }));
    assert.strictEqual(logger.enabled(), true);

    manager.getSession.mock.mockImplementation(() => undefined);
    assert.strictEqual(logger.enabled(), true);
    assert.strictEqual(manager.exportsWithoutSession.mock.callCount(), 1);
});

test('patchLoggerProviderForSessionSampling only patches each logger once', () => {
    const logger = {enabled: undefined};
    const getLogger = mock.fn(() => logger);
    const provider = {getLogger};
    const manager = {
        getSession: mock.fn(() => ({
            id: 's-1',
            sampled: true,
            samplingRate: 1,
        })),
        exportsWithoutSession: mock.fn(() => false),
    };

    patchLoggerProviderForSessionSampling(
        provider,
        /** @type {any} */ (manager)
    );
    provider.getLogger('a', '1');
    provider.getLogger('a', '1');
    assert.strictEqual(getLogger.mock.callCount(), 2);
});
