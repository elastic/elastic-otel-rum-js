/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {detectResource} from '../../lib/detector.js';
import {
    BrowserDimensionsLogRecordProcessor,
    BrowserDimensionsSpanProcessor,
} from '../../lib/browser-dimensions.js';

/**
 * @param {import('node:test').TestContext} t
 * @param {object | undefined} window
 */
function mockWindow(t, window) {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', {
        value: window,
        configurable: true,
    });
    t.after(() => {
        if (original) {
            Object.defineProperty(globalThis, 'window', original);
        } else {
            delete globalThis.window;
        }
    });
}

/** @returns {{attributes: Record<string, number>, setAttribute(key: string, value: number): void}} */
function createTarget() {
    return {
        attributes: {},
        setAttribute(key, value) {
            this.attributes[key] = value;
        },
    };
}

/**
 * Runs each processor against a fresh target, the way the SDK does for every
 * log record on emit and every span on start.
 * @type {Array<[string, (collectScreenSize?: boolean) => (target: ReturnType<typeof createTarget>) => void]>}
 */
const processors = [
    [
        'log record',
        (collectScreenSize) => {
            const processor = new BrowserDimensionsLogRecordProcessor(
                collectScreenSize
            );
            return (target) => processor.onEmit(target);
        },
    ],
    [
        'span',
        (collectScreenSize) => {
            const processor = new BrowserDimensionsSpanProcessor(
                collectScreenSize
            );
            return (target) => processor.onStart(target);
        },
    ],
];

test('resource detection does not automatically collect dimensions', (t) => {
    mockWindow(t, {
        get screen() {
            assert.fail('resource detection must not read screen dimensions');
        },
    });
    const attributes = detectResource({}, 'test', undefined);
    assert.equal(attributes['browser.screen.width'], undefined);
    assert.equal(attributes['browser.screen.height'], undefined);
    assert.equal(attributes['browser.viewport.width'], undefined);
    const explicit = detectResource(
        {'browser.screen.width': 1024},
        'test',
        undefined
    );
    assert.equal(explicit['browser.screen.width'], 1024);
});

for (const [kind, create] of processors) {
    test(`${kind}: screen opt-out avoids reading the screen and keeps viewport collection`, (t) => {
        mockWindow(t, {
            get screen() {
                assert.fail(
                    'screen must not be read when collection is disabled'
                );
            },
            innerWidth: 800,
            innerHeight: 600,
        });
        const target = createTarget();
        create(false)(target);
        assert.deepEqual(target.attributes, {
            'browser.viewport.width': 800,
            'browser.viewport.height': 600,
        });
    });

    for (const screen of [
        undefined,
        {},
        {width: 0, height: -1},
        {width: NaN, height: Infinity},
        {width: '1920', height: null},
    ]) {
        test(`${kind}: unavailable or invalid screen dimensions are omitted: ${JSON.stringify(screen)}`, (t) => {
            mockWindow(t, {screen});
            const target = createTarget();
            create()(target);
            assert.deepEqual(target.attributes, {});
        });
    }

    for (const win of [
        undefined,
        {},
        {innerWidth: 0, innerHeight: -1},
        {innerWidth: NaN, innerHeight: Infinity},
    ]) {
        test(`${kind}: unavailable or invalid viewport dimensions are omitted: ${JSON.stringify(win)}`, (t) => {
            mockWindow(t, win);
            const target = createTarget();
            create()(target);
            assert.deepEqual(target.attributes, {});
        });
    }

    test(`${kind}: each record gets the dimensions current when it is processed`, (t) => {
        const win = {
            screen: {width: 1920, height: 1080},
            innerWidth: 800,
            innerHeight: 600,
            devicePixelRatio: 2,
        };
        mockWindow(t, win);
        const process = create();

        const first = createTarget();
        process(first);
        assert.deepEqual(first.attributes, {
            'browser.screen.width': 1920,
            'browser.screen.height': 1080,
            'browser.viewport.width': 800,
            'browser.viewport.height': 600,
        });

        win.screen = {width: 1080, height: 1920};
        win.innerWidth = 600;
        win.innerHeight = 800;
        const second = createTarget();
        process(second);
        win.screen.width = 2560;
        win.innerWidth = 1000;
        assert.deepEqual(second.attributes, {
            'browser.screen.width': 1080,
            'browser.screen.height': 1920,
            'browser.viewport.width': 600,
            'browser.viewport.height': 800,
        });
        // Earlier records keep their original dimensions.
        assert.equal(first.attributes['browser.screen.width'], 1920);
        assert.equal(first.attributes['browser.viewport.width'], 800);
    });
}

test('log records are processed regardless of event name', (t) => {
    mockWindow(t, {
        screen: {width: 1920, height: 1080},
        innerWidth: 800,
        innerHeight: 600,
    });
    const processor = new BrowserDimensionsLogRecordProcessor();
    for (const eventName of [
        'browser.navigation',
        'browser.navigation_timing',
        'browser.resource_timing',
        'exception',
        'session.start',
        undefined,
    ]) {
        const record = {...createTarget(), eventName};
        processor.onEmit(record);
        assert.deepEqual(
            record.attributes,
            {
                'browser.screen.width': 1920,
                'browser.screen.height': 1080,
                'browser.viewport.width': 800,
                'browser.viewport.height': 600,
            },
            String(eventName)
        );
    }
});

test('span processor has no work to do on end, flush or shutdown', async () => {
    const processor = new BrowserDimensionsSpanProcessor();
    assert.equal(processor.onEnd(), undefined);
    await processor.forceFlush();
    await processor.shutdown();
});
