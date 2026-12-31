/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {suite, test} from 'node:test';

import {ClickNameLogRecordProcessor} from '../../../lib/click-label/processor.js';
import {el} from './fake-dom.js';

/**
 * @param {string} eventName
 * @param {Record<string, unknown>} attributes
 */
function logRecord(eventName, attributes) {
    return {
        eventName,
        attributes: {...attributes},
        /** @param {Record<string, unknown>} attrs */
        setAttributes(attrs) {
            Object.assign(this.attributes, attrs);
        },
    };
}

/** @param {Record<string, unknown>} [overrides] */
function clickRecord(overrides = {}) {
    return logRecord('browser.user_action.click', {
        'browser.css_selector': '#main > button.pay',
        'browser.tag_name': 'BUTTON',
        'browser.page.x': 10,
        'browser.page.y': 20,
        ...overrides,
    });
}

/**
 * @param {Element | undefined} element
 * @param {'auto' | 'attribute-only'} [mode]
 */
function createProcessor(element, mode = 'auto') {
    return new ClickNameLogRecordProcessor({
        tracker: {start() {}, stop() {}, targetOf: () => element},
        resolveOptions: {mode},
    });
}

suite('ClickNameLogRecordProcessor', () => {
    test('names a click from the clicked element', () => {
        const processor = createProcessor(el('button', {innerText: 'Pay now'}));
        const record = clickRecord();
        processor.onEmit(record);
        assert.strictEqual(
            record.attributes['browser.user_action.name'],
            'Pay now'
        );
        assert.strictEqual(
            record.attributes['browser.user_action.name_source'],
            'text'
        );
        assert.strictEqual(
            record.attributes['browser.css_selector'],
            '#main > button.pay',
            'keeps the selector'
        );
    });

    test('reports an explicit name as "attribute"', () => {
        const processor = createProcessor(
            el('button', {attrs: {'data-otel-action': 'checkout'}})
        );
        const record = clickRecord();
        processor.onEmit(record);
        assert.strictEqual(
            record.attributes['browser.user_action.name'],
            'checkout'
        );
        assert.strictEqual(
            record.attributes['browser.user_action.name_source'],
            'attribute'
        );
    });

    test('falls back to the selector when the element gives no name', () => {
        const processor = createProcessor(
            el('div', {innerText: 'Not clickable'})
        );
        const record = clickRecord();
        processor.onEmit(record);
        assert.strictEqual(
            record.attributes['browser.user_action.name'],
            '#main > button.pay'
        );
        assert.strictEqual(
            record.attributes['browser.user_action.name_source'],
            'selector'
        );
    });

    test('falls back to the selector when the click is not the one being dispatched', () => {
        const processor = createProcessor(undefined);
        const record = clickRecord();
        processor.onEmit(record);
        assert.strictEqual(
            record.attributes['browser.user_action.name_source'],
            'selector'
        );
    });

    test('falls back to the selector in "attribute-only" mode', () => {
        const processor = createProcessor(
            el('button', {innerText: 'Pay now'}),
            'attribute-only'
        );
        const record = clickRecord();
        processor.onEmit(record);
        assert.strictEqual(
            record.attributes['browser.user_action.name'],
            '#main > button.pay'
        );
        assert.strictEqual(
            record.attributes['browser.user_action.name_source'],
            'selector'
        );
    });

    test('adds nothing without a name and a selector', () => {
        const processor = createProcessor(undefined);
        const record = clickRecord({'browser.css_selector': undefined});
        processor.onEmit(record);
        assert.strictEqual(
            record.attributes['browser.user_action.name'],
            undefined
        );
        assert.strictEqual(
            record.attributes['browser.user_action.name_source'],
            undefined
        );
    });

    test('leaves other log records alone', () => {
        const processor = createProcessor(el('button', {innerText: 'Pay now'}));
        for (const eventName of [
            'elastic.frustration.rage_click',
            'browser.navigation',
            'elastic.replay.event',
        ]) {
            const record = logRecord(eventName, {
                'browser.css_selector': '#main > button.pay',
            });
            processor.onEmit(record);
            assert.strictEqual(
                record.attributes['browser.user_action.name'],
                undefined,
                eventName
            );
        }
    });

    test('flush and shutdown resolve', async () => {
        const processor = createProcessor(undefined);
        await processor.forceFlush();
        await processor.shutdown();
    });
});
