/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {afterEach, beforeEach, suite, test} from 'node:test';

import {createClickTracker} from '../../../lib/click-label/click-tracker.js';
import {el} from './fake-dom.js';

/** @type {Map<string, Set<(event: any) => void>>} */
let listeners;
/** @type {Array<{type: string, capture: unknown}>} */
let added;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

beforeEach(() => {
    listeners = new Map();
    added = [];
    Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: {
            addEventListener(
                /** @type {string} */ type,
                /** @type {(event: any) => void} */ listener,
                /** @type {unknown} */ capture
            ) {
                added.push({type, capture});
                listeners.set(
                    type,
                    (listeners.get(type) ?? new Set()).add(listener)
                );
            },
            removeEventListener(
                /** @type {string} */ type,
                /** @type {(event: any) => void} */ listener
            ) {
                listeners.get(type)?.delete(listener);
            },
        },
    });
});

afterEach(() => {
    if (originalWindow) {
        Object.defineProperty(globalThis, 'window', originalWindow);
    } else {
        // @ts-expect-error - restoring the Node environment
        delete globalThis.window;
    }
});

/**
 * @param {string} type
 * @param {unknown} event
 */
function dispatch(type, event) {
    for (const listener of listeners.get(type) ?? []) {
        listener(event);
    }
}

const ATTRS = {
    'browser.tag_name': 'BUTTON',
    'browser.page.x': 10,
    'browser.page.y': 20,
};

suite('createClickTracker', () => {
    test('listens to click, auxclick and contextmenu in the capture phase', () => {
        const tracker = createClickTracker();
        tracker.start();
        assert.deepStrictEqual(added.map(({type}) => type).sort(), [
            'auxclick',
            'click',
            'contextmenu',
        ]);
        assert.ok(added.every(({capture}) => capture === true));
        tracker.stop();
    });

    test('returns the element of the click being dispatched', () => {
        const tracker = createClickTracker();
        tracker.start();
        const button = el('button');
        dispatch('click', {target: button, pageX: 10, pageY: 20});
        assert.strictEqual(tracker.targetOf(ATTRS), button);
        tracker.stop();
    });

    test('returns nothing for a record of a different click', () => {
        const tracker = createClickTracker();
        tracker.start();
        dispatch('click', {target: el('button'), pageX: 10, pageY: 20});
        assert.strictEqual(
            tracker.targetOf({...ATTRS, 'browser.tag_name': 'A'}),
            undefined
        );
        assert.strictEqual(
            tracker.targetOf({...ATTRS, 'browser.page.x': 11}),
            undefined
        );
        assert.strictEqual(
            tracker.targetOf({...ATTRS, 'browser.page.y': 21}),
            undefined
        );
        tracker.stop();
    });

    test('returns nothing before any click', () => {
        const tracker = createClickTracker();
        tracker.start();
        assert.strictEqual(tracker.targetOf(ATTRS), undefined);
        tracker.stop();
    });

    test('ignores events that do not target an element', () => {
        const tracker = createClickTracker();
        tracker.start();
        dispatch('click', {target: el('button'), pageX: 10, pageY: 20});
        dispatch('click', {target: {}, pageX: 10, pageY: 20});
        assert.strictEqual(tracker.targetOf(ATTRS), undefined);
        dispatch('click', {target: null, pageX: 10, pageY: 20});
        assert.strictEqual(tracker.targetOf(ATTRS), undefined);
        tracker.stop();
    });

    test('forgets the element once the click is over', (t) => {
        t.mock.timers.enable({apis: ['setTimeout']});
        const tracker = createClickTracker();
        tracker.start();
        dispatch('click', {target: el('button'), pageX: 10, pageY: 20});
        assert.ok(tracker.targetOf(ATTRS));
        t.mock.timers.tick(0);
        assert.strictEqual(tracker.targetOf(ATTRS), undefined);
        tracker.stop();
    });

    test('an old timer does not drop a newer click', (t) => {
        /** @type {Array<() => void>} */
        const timers = [];
        t.mock.method(
            globalThis,
            'setTimeout',
            (/** @type {() => void} */ cb) => {
                timers.push(cb);
                return timers.length;
            }
        );
        t.mock.method(globalThis, 'clearTimeout', () => {});
        const tracker = createClickTracker();
        tracker.start();
        const first = el('button');
        dispatch('click', {target: first, pageX: 10, pageY: 20});
        const second = el('button');
        dispatch('click', {target: second, pageX: 10, pageY: 20});
        assert.strictEqual(timers.length, 2);
        // The timer of the first click fires after the second one was seen
        timers[0]();
        assert.strictEqual(tracker.targetOf(ATTRS), second);
        tracker.stop();
    });

    test('hands out the element once and cancels its timer', (t) => {
        t.mock.timers.enable({apis: ['setTimeout']});
        const cleared = t.mock.method(globalThis, 'clearTimeout');
        const tracker = createClickTracker();
        tracker.start();
        const button = el('button');
        dispatch('click', {target: button, pageX: 10, pageY: 20});
        assert.strictEqual(tracker.targetOf(ATTRS), button);
        assert.strictEqual(cleared.mock.callCount(), 1);
        assert.strictEqual(tracker.targetOf(ATTRS), undefined);
        tracker.stop();
    });

    test('cancels the timer of a click when the tracker stops', (t) => {
        t.mock.timers.enable({apis: ['setTimeout']});
        const cleared = t.mock.method(globalThis, 'clearTimeout');
        const tracker = createClickTracker();
        tracker.start();
        dispatch('click', {target: el('button'), pageX: 10, pageY: 20});
        tracker.stop();
        assert.strictEqual(cleared.mock.callCount(), 1);
    });

    test('ignores an event without a target object', () => {
        const tracker = createClickTracker();
        tracker.start();
        dispatch('click', {target: undefined, pageX: 10, pageY: 20});
        assert.strictEqual(tracker.targetOf(ATTRS), undefined);
        tracker.stop();
    });

    test('stop removes the listeners and forgets the element', () => {
        const tracker = createClickTracker();
        tracker.start();
        dispatch('click', {target: el('button'), pageX: 10, pageY: 20});
        tracker.stop();
        assert.strictEqual(tracker.targetOf(ATTRS), undefined);
        for (const set of listeners.values()) {
            assert.strictEqual(set.size, 0);
        }
    });
});
