/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {afterEach, beforeEach, suite, test} from 'node:test';

import {normalizeClickLabelsConfig} from '../../../lib/click-label/config.js';
import {clickLabelFeature} from '../../../lib/click-label/feature.js';
import {buildMaskedSelector} from '../../../lib/click-label/masked-selector.js';
import {ClickNameLogRecordProcessor} from '../../../lib/click-label/processor.js';
import {
    mockFeatureRuntime,
    mockFeatureStartDeps,
} from '../sdk-feature-test-utils.js';
import {el} from './fake-dom.js';

/** @type {Map<string, Set<(event: any) => void>>} */
let listeners;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

beforeEach(() => {
    listeners = new Map();
    Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: {
            addEventListener(
                /** @type {string} */ type,
                /** @type {(event: any) => void} */ listener
            ) {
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

/** @param {Record<string, unknown>} [config] */
function createFeature(config = {}) {
    return clickLabelFeature.create(
        clickLabelFeature.normalizeConfig(config),
        mockFeatureRuntime()
    );
}

/** @param {string} type */
function listenerCount(type) {
    return listeners.get(type)?.size ?? 0;
}

suite('normalizeClickLabelsConfig', () => {
    test('defaults to "auto"', () => {
        assert.strictEqual(normalizeClickLabelsConfig(undefined), 'auto');
    });

    test('accepts the documented values', () => {
        assert.strictEqual(normalizeClickLabelsConfig('auto'), 'auto');
        assert.strictEqual(
            normalizeClickLabelsConfig('attribute-only'),
            'attribute-only'
        );
    });

    test('uses "auto" for anything else', () => {
        for (const value of [null, true, false, 1, '', 'off', 'AUTO', {}]) {
            assert.strictEqual(
                normalizeClickLabelsConfig(value),
                'auto',
                String(value)
            );
        }
    });
});

suite('buildMaskedSelector', () => {
    test('always includes the replay markers', () => {
        assert.strictEqual(
            buildMaskedSelector(undefined),
            '[data-elastic-replay="mask"],[data-elastic-replay="block"]'
        );
    });

    test('adds the configured selectors, as a string or a list', () => {
        assert.strictEqual(
            buildMaskedSelector({
                maskTextSelector: '.mask-me',
                blockSelector: ['.block-me', '#secret'],
            }),
            '[data-elastic-replay="mask"],[data-elastic-replay="block"],.mask-me,.block-me,#secret'
        );
    });

    test('adds the block class as a class selector', () => {
        assert.strictEqual(
            buildMaskedSelector({blockClass: 'private'}),
            '[data-elastic-replay="mask"],[data-elastic-replay="block"],[class~="private"]'
        );
    });

    test('escapes the block class', () => {
        assert.ok(
            buildMaskedSelector({blockClass: 'a"]b\\c'}).endsWith(
                '[class~="a\\"]b\\\\c"]'
            )
        );
    });

    test('drops a block class that makes an invalid selector', () => {
        const original = Object.getOwnPropertyDescriptor(
            globalThis,
            'document'
        );
        Object.defineProperty(globalThis, 'document', {
            configurable: true,
            value: {
                createDocumentFragment: () => ({
                    querySelector(/** @type {string} */ selector) {
                        if (/[\n\r\f]/.test(selector)) {
                            throw new SyntaxError('invalid selector');
                        }
                    },
                }),
            },
        });
        try {
            assert.strictEqual(
                buildMaskedSelector({blockClass: 'a\nb', blockSelector: '.ok'}),
                '[data-elastic-replay="mask"],[data-elastic-replay="block"],.ok'
            );
            assert.ok(
                buildMaskedSelector({blockClass: 'private'}).endsWith(
                    '[class~="private"]'
                )
            );
        } finally {
            if (original) {
                Object.defineProperty(globalThis, 'document', original);
            } else {
                // @ts-expect-error - restoring the Node environment
                delete globalThis.document;
            }
        }
    });

    test('keeps the selectors when the document cannot validate them', () => {
        const original = Object.getOwnPropertyDescriptor(
            globalThis,
            'document'
        );
        Object.defineProperty(globalThis, 'document', {
            configurable: true,
            value: {},
        });
        try {
            assert.ok(
                buildMaskedSelector({blockSelector: '.ok'}).endsWith('.ok')
            );
        } finally {
            if (original) {
                Object.defineProperty(globalThis, 'document', original);
            } else {
                // @ts-expect-error - restoring the Node environment
                delete globalThis.document;
            }
        }
    });

    test('ignores values of the wrong type', () => {
        assert.strictEqual(
            buildMaskedSelector(
                // @ts-expect-error - invalid configuration on purpose
                {
                    maskTextSelector: 1,
                    blockSelector: [2, '', '.ok'],
                    blockClass: 3,
                }
            ),
            '[data-elastic-replay="mask"],[data-elastic-replay="block"],.ok'
        );
    });
});

suite('clickLabelFeature', () => {
    test('normalizeConfig sets the mode and keeps the rest', () => {
        assert.deepStrictEqual(
            clickLabelFeature.normalizeConfig({serviceName: 's'}),
            {
                serviceName: 's',
                clickLabels: 'auto',
            }
        );
        assert.strictEqual(
            clickLabelFeature.normalizeConfig({clickLabels: 'attribute-only'})
                .clickLabels,
            'attribute-only'
        );
    });

    test('registers one log record processor and no public API', () => {
        const feature = createFeature();
        assert.strictEqual(feature.name, 'click-label');
        assert.deepStrictEqual(feature.api, {});
        assert.strictEqual(feature.components.logs?.processors?.length, 1);
        assert.ok(
            feature.components.logs?.processors?.[0] instanceof
                ClickNameLogRecordProcessor
        );
        assert.strictEqual(feature.components.traces, undefined);
    });

    test('listens to clicks between start and shutdown', () => {
        const feature = createFeature();
        assert.strictEqual(listenerCount('click'), 0);
        feature.start(mockFeatureStartDeps());
        assert.strictEqual(listenerCount('click'), 1);
        assert.strictEqual(listenerCount('auxclick'), 1);
        assert.strictEqual(listenerCount('contextmenu'), 1);
        feature.shutdown();
        assert.strictEqual(listenerCount('click'), 0);
    });

    test('does nothing when the user-action instrumentation is disabled', () => {
        const feature = createFeature({
            disableInstrumentations: ['user-action'],
        });
        assert.deepStrictEqual(feature.components, {});
        feature.start(mockFeatureStartDeps());
        assert.strictEqual(listenerCount('click'), 0);
        feature.shutdown();
    });

    for (const value of ['user-action', 123, {}]) {
        test(`ignores a "disableInstrumentations" that is not a list (${JSON.stringify(value)})`, () => {
            const feature = createFeature({
                // @ts-expect-error - invalid configuration on purpose
                disableInstrumentations: value,
            });
            feature.start(mockFeatureStartDeps());
            assert.strictEqual(listenerCount('click'), 1);
            feature.shutdown();
        });
    }

    test('names a click end to end', () => {
        const feature = createFeature();
        feature.start(mockFeatureStartDeps());
        const [processor] = feature.components.logs?.processors ?? [];

        const button = el('button', {innerText: 'Place order'});
        for (const listener of listeners.get('click') ?? []) {
            listener({target: button, pageX: 5, pageY: 6});
        }
        const attributes = {
            'browser.css_selector': 'button',
            'browser.tag_name': 'BUTTON',
            'browser.page.x': 5,
            'browser.page.y': 6,
        };
        const record = {
            eventName: 'browser.user_action.click',
            attributes,
            /** @param {Record<string, unknown>} attrs */
            setAttributes(attrs) {
                Object.assign(attributes, attrs);
            },
        };
        // @ts-expect-error - minimal log record
        processor.onEmit(record);
        assert.strictEqual(
            attributes['browser.user_action.name'],
            'Place order'
        );
        feature.shutdown();
    });

    test('does not name text inside the selectors configured for replay', () => {
        const feature = createFeature({
            replay: {privacy: {maskTextSelector: '[data-private="1"]'}},
        });
        feature.start(mockFeatureStartDeps());
        const [processor] = feature.components.logs?.processors ?? [];

        const region = el('div', {attrs: {'data-private': '1'}});
        const link = el('a', {
            parent: region,
            attrs: {href: '/profile'},
            innerText: 'Jane Doe',
        });
        for (const listener of listeners.get('click') ?? []) {
            listener({target: link, pageX: 1, pageY: 2});
        }
        const attributes = {
            'browser.css_selector': '#profile',
            'browser.tag_name': 'A',
            'browser.page.x': 1,
            'browser.page.y': 2,
        };
        const record = {
            eventName: 'browser.user_action.click',
            attributes,
            /** @param {Record<string, unknown>} attrs */
            setAttributes(attrs) {
                Object.assign(attributes, attrs);
            },
        };
        // @ts-expect-error - minimal log record
        processor.onEmit(record);
        assert.strictEqual(attributes['browser.user_action.name'], '#profile');
        assert.strictEqual(
            attributes['browser.user_action.name_source'],
            'selector'
        );
        feature.shutdown();
    });
});
