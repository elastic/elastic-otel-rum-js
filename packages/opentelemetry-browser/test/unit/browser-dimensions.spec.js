/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {test} from 'node:test';

import {detectResource} from '../../lib/detector.js';
import {ViewportLogRecordProcessor} from '../../lib/viewport.js';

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

/** @param {string} eventName */
function createLogRecord(eventName) {
    return {
        eventName,
        attributes: {},
        setAttribute(key, value) {
            this.attributes[key] = value;
        },
    };
}

test('screen dimensions are raw CSS pixels on the resource', (t) => {
    mockWindow(t, {
        screen: {width: 1920, height: 1080},
        innerWidth: 800,
        innerHeight: 600,
        devicePixelRatio: 2,
    });
    const attributes = detectResource({}, 'test', undefined);
    assert.equal(attributes['browser.screen.width'], 1920);
    assert.equal(attributes['browser.screen.height'], 1080);
    assert.equal(attributes['browser.viewport.width'], undefined);
    assert.equal(attributes['screen.size'], undefined);
});

test('screen opt-out avoids reading the screen and preserves explicit attributes', (t) => {
    mockWindow(t, {
        get screen() {
            assert.fail('screen must not be read when collection is disabled');
        },
    });
    const attributes = detectResource({}, 'test', undefined, false);
    assert.equal(attributes['browser.screen.width'], undefined);
    assert.equal(attributes['browser.screen.height'], undefined);
    const explicit = detectResource(
        {'browser.screen.width': 1024},
        'test',
        undefined,
        false
    );
    assert.equal(explicit['browser.screen.width'], 1024);
});

for (const screen of [
    undefined,
    {},
    {width: 0, height: -1},
    {width: NaN, height: Infinity},
]) {
    test(`unavailable or invalid screen dimensions are omitted: ${JSON.stringify(screen)}`, (t) => {
        mockWindow(t, {screen});
        const attributes = detectResource({}, 'test', undefined);
        assert.equal(attributes['browser.screen.width'], undefined);
        assert.equal(attributes['browser.screen.height'], undefined);
    });
}

test('viewport dimensions are captured at emission and updated for later navigations', (t) => {
    const win = {innerWidth: 800, innerHeight: 600, devicePixelRatio: 2};
    mockWindow(t, win);
    const processor = new ViewportLogRecordProcessor();
    for (const eventName of [
        'browser.navigation',
        'browser.navigation_timing',
    ]) {
        const record = createLogRecord(eventName);
        // @ts-expect-error -- only the relevant log record fields are needed
        processor.onEmit(record);
        assert.deepEqual(record.attributes, {
            'browser.viewport.width': 800,
            'browser.viewport.height': 600,
        });
    }
    win.innerWidth = 600;
    win.innerHeight = 800;
    const record = createLogRecord('browser.navigation');
    // @ts-expect-error -- only the relevant log record fields are needed
    processor.onEmit(record);
    win.innerWidth = 1000;
    assert.deepEqual(record.attributes, {
        'browser.viewport.width': 600,
        'browser.viewport.height': 800,
    });
});

test('unrelated records do not read viewport dimensions', (t) => {
    mockWindow(t, {
        get innerWidth() {
            assert.fail('unrelated events must not read viewport dimensions');
        },
    });
    const processor = new ViewportLogRecordProcessor();
    for (const name of [
        'exception',
        'session.start',
        'browser.resource_timing',
    ]) {
        const record = createLogRecord(name);
        // @ts-expect-error -- only the relevant log record fields are needed
        processor.onEmit(record);
        assert.deepEqual(record.attributes, {});
    }
});

for (const win of [
    undefined,
    {},
    {innerWidth: 0, innerHeight: -1},
    {innerWidth: NaN, innerHeight: Infinity},
]) {
    test(`unavailable or invalid viewport dimensions are omitted: ${JSON.stringify(win)}`, (t) => {
        mockWindow(t, win);
        const record = createLogRecord('browser.navigation_timing');
        // @ts-expect-error -- only the relevant log record fields are needed
        new ViewportLogRecordProcessor().onEmit(record);
        assert.deepEqual(record.attributes, {});
    });
}
