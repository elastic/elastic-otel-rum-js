/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {createBrowserDimensionsFeature} from '../../../lib/browser-dimensions/feature.js';
import {
    BrowserDimensionsLogRecordProcessor,
    BrowserDimensionsSpanProcessor,
} from '../../../lib/browser-dimensions/processors.js';

test('createBrowserDimensionsFeature - exposes dimension processors', () => {
    const feature = createBrowserDimensionsFeature();

    assert.strictEqual(feature.name, 'browser-dimensions');
    assert.strictEqual(feature.components.traces?.processors?.length, 1);
    assert.ok(
        feature.components.traces?.processors?.[0] instanceof
            BrowserDimensionsSpanProcessor
    );
    assert.strictEqual(feature.components.logs?.processors?.length, 1);
    assert.ok(
        feature.components.logs?.processors?.[0] instanceof
            BrowserDimensionsLogRecordProcessor
    );
    assert.strictEqual(typeof feature.start, 'function');
    assert.strictEqual(typeof feature.shutdown, 'function');
});
