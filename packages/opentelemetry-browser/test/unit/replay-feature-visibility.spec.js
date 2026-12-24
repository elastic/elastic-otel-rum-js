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

/**
 * @param {import('node:test').TestContext} t
 */
function stubDocument(t) {
    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), {
        visibilityState: 'visible',
    });
    // @ts-expect-error - minimal stubs
    globalThis.window = win;
    // @ts-expect-error - minimal stubs
    globalThis.document = doc;
    t.after(() => {
        globalThis.window = originalWindow;
        globalThis.document = originalDocument;
    });
    return doc;
}

test('createReplayFeature - tab visibility recording gates', async (t) => {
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

    await t.test(
        'pauses on hidden and resumes on session:activity after visible',
        () => {
            captureStart.mock.resetCalls();
            captureStop.mock.resetCalls();
            const rt = mockFeatureRuntime();
            const feature = replayFeature.create(config, rt);
            const doc = stubDocument(t);
            doc.visibilityState = 'visible';
            feature.start(mockFeatureStartDeps());

            rt.bus.publish('session:start', {
                id: 'session-1',
                startTimestamp: 1,
                sampled: true,
            });
            assert.strictEqual(captureStart.mock.callCount(), 1);
            const stopsBeforeHide = captureStop.mock.callCount();

            doc.visibilityState = 'hidden';
            doc.dispatchEvent(new Event('visibilitychange'));
            assert.strictEqual(
                captureStop.mock.callCount(),
                stopsBeforeHide + 1
            );
            assert.strictEqual(captureStart.mock.callCount(), 1);

            doc.visibilityState = 'visible';
            doc.dispatchEvent(new Event('visibilitychange'));
            assert.strictEqual(captureStart.mock.callCount(), 1);

            rt.bus.publish('session:activity', {type: 'pointerdown'});
            assert.strictEqual(captureStart.mock.callCount(), 2);
            feature.shutdown();
        }
    );

    await t.test(
        'does not start in a background tab until visible and activity',
        () => {
            captureStart.mock.resetCalls();
            captureStop.mock.resetCalls();
            const rt = mockFeatureRuntime();
            const feature = replayFeature.create(config, rt);
            const doc = stubDocument(t);
            doc.visibilityState = 'hidden';

            rt.bus.publish('session:start', {
                id: 'session-2',
                startTimestamp: 2,
                sampled: true,
            });
            feature.start(mockFeatureStartDeps());
            const startsBeforeResume = captureStart.mock.callCount();
            assert.strictEqual(startsBeforeResume, 0);

            doc.visibilityState = 'visible';
            doc.dispatchEvent(new Event('visibilitychange'));
            assert.strictEqual(
                captureStart.mock.callCount(),
                startsBeforeResume
            );

            rt.bus.publish('session:activity', {type: 'keydown'});
            assert.strictEqual(
                captureStart.mock.callCount(),
                startsBeforeResume + 1
            );
            feature.shutdown();
        }
    );

    await t.test(
        'session rotation while gated waits for activity before recording',
        () => {
            captureStart.mock.resetCalls();
            captureStop.mock.resetCalls();
            const rt = mockFeatureRuntime();
            const feature = replayFeature.create(config, rt);
            const doc = stubDocument(t);
            doc.visibilityState = 'visible';
            feature.start(mockFeatureStartDeps());

            rt.bus.publish('session:start', {
                id: 'session-3',
                startTimestamp: 3,
                sampled: true,
            });
            assert.strictEqual(captureStart.mock.callCount(), 1);

            doc.visibilityState = 'hidden';
            doc.dispatchEvent(new Event('visibilitychange'));
            doc.visibilityState = 'visible';
            doc.dispatchEvent(new Event('visibilitychange'));
            assert.strictEqual(captureStart.mock.callCount(), 1);

            rt.bus.publish('session:end', {
                id: 'session-3',
                startTimestamp: 3,
                sampled: true,
            });
            rt.bus.publish('session:start', {
                id: 'session-4',
                startTimestamp: 4,
                sampled: true,
            });
            assert.strictEqual(captureStart.mock.callCount(), 1);

            rt.bus.publish('session:activity', {type: 'click'});
            assert.strictEqual(captureStart.mock.callCount(), 2);
            feature.shutdown();
        }
    );
});
