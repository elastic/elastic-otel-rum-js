/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createRrwebRecorder} from '../../lib/replay/rrweb-recorder.js';
import {defaultReplayPrivacy} from '../../lib/replay/config.js';
import {resolveRrwebRecordOptions} from '../../lib/replay/privacy.js';

test('createRrwebRecorder exposes start and stop', () => {
    const recorder = createRrwebRecorder(
        resolveRrwebRecordOptions(defaultReplayPrivacy())
    );
    assert.strictEqual(typeof recorder.start, 'function');
    assert.strictEqual(typeof recorder.stop, 'function');
});

test('createRrwebRecorder start is a no-op without document', () => {
    const recorder = createRrwebRecorder(
        resolveRrwebRecordOptions(defaultReplayPrivacy())
    );
    let events = 0;
    recorder.start(() => {
        events += 1;
    });
    assert.strictEqual(events, 0);
    recorder.stop();
});
