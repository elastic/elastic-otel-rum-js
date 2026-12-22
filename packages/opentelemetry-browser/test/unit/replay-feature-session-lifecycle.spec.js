/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {mock, test} from 'node:test';

import {
    mockFeatureRuntime,
    mockFeatureStartDeps,
} from './sdk-feature-test-utils.js';
import {installUnitTestGlobals} from './session-utils.js';

installUnitTestGlobals();

test('createReplayFeature - session bus capture lifecycle', async (t) => {
    const captureStart = mock.fn();
    const captureStop = mock.fn(() => Promise.resolve());
    mock.module('../../lib/replay/capture.js', {
        exports: {
            createReplayCapture: mock.fn(() => ({
                start: captureStart,
                stop: captureStop,
            })),
        },
    });
    t.after(() => mock.reset());

    const {replayFeature} = await import('../../lib/replay/feature.js');
    const config = replayFeature.normalizeConfig({replay: {enabled: true}});
    const rt = mockFeatureRuntime();
    const feature = replayFeature.create(config, rt);
    feature.start(mockFeatureStartDeps());

    // Subtests share one mocked feature import (see mock.module above). They must
    // run in order and finish before shutdown(); await enforces that. A second
    // top-level test() would call mock.reset() and break the cached feature module.
    await t.test('session end stops capture', () => {
        rt.bus.publish('session:start', {
            id: 'session-1',
            startTimestamp: 1,
            sampled: true,
        });
        assert.strictEqual(captureStart.mock.callCount(), 1);

        rt.bus.publish('session:end', {
            id: 'session-1',
            startTimestamp: 1,
            sampled: true,
        });
        assert.strictEqual(
            captureStop.mock.callCount(),
            captureStart.mock.callCount() + 1
        );
    });

    await t.test('rotation restarts capture after end', () => {
        const startsAfterEnd = captureStart.mock.callCount();
        const stopsAfterEnd = captureStop.mock.callCount();

        rt.bus.publish('session:start', {
            id: 'session-2',
            startTimestamp: 2,
            sampled: true,
        });
        assert.strictEqual(captureStart.mock.callCount(), startsAfterEnd + 1);
        assert.strictEqual(captureStop.mock.callCount(), stopsAfterEnd + 1);
    });

    feature.shutdown();
});
