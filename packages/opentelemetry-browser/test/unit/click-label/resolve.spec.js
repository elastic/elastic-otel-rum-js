/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {suite, test} from 'node:test';

import {
    MAX_EXPLICIT_NAME_LENGTH,
    MAX_LABEL_LENGTH,
    resolveClickName,
} from '../../../lib/click-label/resolve.js';
import {el} from './fake-dom.js';

const AUTO = {mode: /** @type {const} */ ('auto')};
const ATTRIBUTE_ONLY = {mode: /** @type {const} */ ('attribute-only')};
const MASKED = {
    mode: /** @type {const} */ ('auto'),
    maskedSelector:
        '[data-elastic-replay="mask"],[data-elastic-replay="block"]',
};

suite('resolveClickName - explicit name (data-otel-action)', () => {
    test('uses the value of the clicked element', () => {
        const target = el('div', {attrs: {'data-otel-action': 'checkout'}});
        assert.deepStrictEqual(resolveClickName(target, AUTO), {
            name: 'checkout',
            source: 'attribute',
        });
    });

    test('uses the value on the closest interactive element when an inner element is clicked', () => {
        const button = el('button', {
            attrs: {'data-otel-action': 'add-to-cart'},
        });
        const icon = el('span', {parent: button, text: '+'});
        assert.deepStrictEqual(resolveClickName(icon, AUTO), {
            name: 'add-to-cart',
            source: 'attribute',
        });
    });

    test('ignores a value on a non-interactive ancestor', () => {
        const section = el('section', {attrs: {'data-otel-action': 'section'}});
        const span = el('span', {parent: section, text: 'text'});
        assert.strictEqual(resolveClickName(span, AUTO), undefined);
    });

    test('trims the value and caps it at 128 characters', () => {
        const target = el('button', {
            attrs: {'data-otel-action': `  ${'a'.repeat(300)}  `},
        });
        const resolved = resolveClickName(target, AUTO);
        assert.strictEqual(
            resolved?.name,
            'a'.repeat(MAX_EXPLICIT_NAME_LENGTH)
        );
        assert.strictEqual(resolved?.source, 'attribute');
    });

    test('ignores an empty value', () => {
        const target = el('button', {
            attrs: {'data-otel-action': '   '},
            text: 'Pay',
            innerText: 'Pay',
        });
        assert.deepStrictEqual(resolveClickName(target, AUTO), {
            name: 'Pay',
            source: 'text',
        });
    });

    test('applies in "attribute-only" mode', () => {
        const target = el('button', {
            attrs: {'data-otel-action': 'checkout'},
            innerText: 'Pay',
        });
        assert.deepStrictEqual(resolveClickName(target, ATTRIBUTE_ONLY), {
            name: 'checkout',
            source: 'attribute',
        });
    });

    test('applies inside a masked region', () => {
        const region = el('div', {attrs: {'data-elastic-replay': 'mask'}});
        const button = el('button', {
            parent: region,
            attrs: {'data-otel-action': 'reveal-card'},
        });
        assert.deepStrictEqual(resolveClickName(button, MASKED), {
            name: 'reveal-card',
            source: 'attribute',
        });
    });
});

suite('resolveClickName - labels from the element', () => {
    test('prefers aria-label over text and title', () => {
        const button = el('button', {
            attrs: {'aria-label': 'Close dialog', title: 'Close'},
            innerText: 'x',
        });
        assert.deepStrictEqual(resolveClickName(button, AUTO), {
            name: 'Close dialog',
            source: 'label',
        });
    });

    test('prefers text over title', () => {
        const button = el('button', {
            attrs: {title: 'Pay with a card'},
            innerText: 'Pay now',
        });
        assert.deepStrictEqual(resolveClickName(button, AUTO), {
            name: 'Pay now',
            source: 'text',
        });
    });

    test('uses the title when there is no text', () => {
        const button = el('button', {attrs: {title: 'Open menu'}});
        assert.deepStrictEqual(resolveClickName(button, AUTO), {
            name: 'Open menu',
            source: 'label',
        });
    });

    test('reads the label of the interactive element when an inner element is clicked', () => {
        const link = el('a', {attrs: {href: '/cart'}, innerText: 'Cart (3)'});
        const icon = el('span', {parent: link, innerText: ''});
        assert.deepStrictEqual(resolveClickName(icon, AUTO), {
            name: 'Cart (3)',
            source: 'text',
        });
    });

    test('supports the interactive roles', () => {
        for (const role of ['button', 'link', 'menuitem', 'tab']) {
            const target = el('div', {attrs: {role}, innerText: 'Go'});
            assert.deepStrictEqual(
                resolveClickName(target, AUTO),
                {name: 'Go', source: 'text'},
                role
            );
        }
    });

    test('uses the value of a button input', () => {
        for (const type of ['button', 'submit']) {
            const input = el('input', {attrs: {type, value: 'Send'}});
            assert.deepStrictEqual(
                resolveClickName(input, AUTO),
                {name: 'Send', source: 'text'},
                type
            );
        }
    });

    test('falls back to textContent when innerText is not available', () => {
        const button = el('button', {text: 'Subscribe'});
        assert.deepStrictEqual(resolveClickName(button, AUTO), {
            name: 'Subscribe',
            source: 'text',
        });
    });

    test('collapses whitespace', () => {
        const button = el('button', {innerText: '  Add \n\t to   cart '});
        assert.strictEqual(resolveClickName(button, AUTO)?.name, 'Add to cart');
    });

    test('cuts a long label to 64 characters with an ellipsis', () => {
        const button = el('button', {innerText: 'b'.repeat(200)});
        const name = resolveClickName(button, AUTO)?.name ?? '';
        assert.strictEqual(name.length, MAX_LABEL_LENGTH);
        assert.strictEqual(name, `${'b'.repeat(MAX_LABEL_LENGTH - 1)}\u2026`);
    });

    test('keeps a label of exactly 64 characters', () => {
        const button = el('button', {
            innerText: 'c'.repeat(MAX_LABEL_LENGTH),
        });
        assert.strictEqual(
            resolveClickName(button, AUTO)?.name,
            'c'.repeat(MAX_LABEL_LENGTH)
        );
    });

    test('skips a blank aria-label and text', () => {
        const button = el('button', {
            attrs: {'aria-label': '  ', title: 'Help'},
            innerText: ' \n ',
        });
        assert.deepStrictEqual(resolveClickName(button, AUTO), {
            name: 'Help',
            source: 'label',
        });
    });

    test('has no label when the element has no text', () => {
        assert.strictEqual(resolveClickName(el('button'), AUTO), undefined);
    });

    test('gives no label in "attribute-only" mode', () => {
        const button = el('button', {
            attrs: {'aria-label': 'Close', title: 'Close'},
            innerText: 'x',
        });
        assert.strictEqual(resolveClickName(button, ATTRIBUTE_ONLY), undefined);
    });
});

suite('resolveClickName - elements that never give a label', () => {
    test('a non-interactive element', () => {
        for (const tag of ['div', 'span', 'p', 'h1', 'li', 'td']) {
            const target = el(tag, {
                attrs: {'aria-label': 'Label', title: 'Title'},
                innerText: 'Some text',
            });
            assert.strictEqual(resolveClickName(target, AUTO), undefined, tag);
        }
    });

    test('a link without href', () => {
        const link = el('a', {innerText: 'Anchor'});
        assert.strictEqual(resolveClickName(link, AUTO), undefined);
    });

    test('form fields', () => {
        const fields = [
            el('input', {attrs: {type: 'text', value: 'jane@example.com'}}),
            el('input', {attrs: {type: 'password', value: 'secret'}}),
            el('input', {attrs: {type: 'checkbox'}}),
            el('input'),
            el('textarea', {text: 'draft'}),
            el('select'),
            el('div', {
                attrs: {contenteditable: 'true', role: 'button'},
                innerText: 'typed text',
            }),
        ];
        for (const field of fields) {
            assert.strictEqual(
                resolveClickName(field, AUTO),
                undefined,
                field.localName
            );
        }
    });

    test('a field inside an interactive element', () => {
        const card = el('div', {attrs: {role: 'button'}});
        const field = el('input', {parent: card, attrs: {type: 'text'}});
        assert.strictEqual(resolveClickName(field, AUTO), undefined);
    });

    test('the text of an interactive element that contains a field', () => {
        const card = el('div', {
            attrs: {role: 'button'},
            innerText: 'Card 4111 1111 1111 1111',
        });
        const label = el('span', {parent: card, innerText: 'Card'});
        el('input', {parent: card, attrs: {type: 'text'}});
        assert.strictEqual(resolveClickName(label, AUTO), undefined);
    });
});

suite('resolveClickName - masked or blocked elements', () => {
    for (const marker of ['mask', 'block']) {
        test(`no label inside data-elastic-replay="${marker}"`, () => {
            const region = el('div', {attrs: {'data-elastic-replay': marker}});
            const button = el('button', {
                parent: region,
                attrs: {'aria-label': 'Account jane', title: 'Jane'},
                innerText: 'jane@example.com',
            });
            assert.strictEqual(resolveClickName(button, MASKED), undefined);
        });

        test(`no label on an element marked "${marker}" itself`, () => {
            const button = el('button', {
                attrs: {'data-elastic-replay': marker},
                innerText: 'Secret',
            });
            assert.strictEqual(resolveClickName(button, MASKED), undefined);
        });
    }

    test('no text when a masked element is inside the clicked one', () => {
        const button = el('button', {innerText: 'Pay 4111 1111 1111 1111'});
        el('span', {parent: button, attrs: {'data-elastic-replay': 'mask'}});
        assert.strictEqual(resolveClickName(button, MASKED), undefined);
    });

    test('no aria-label or title when a masked element is inside the clicked one', () => {
        const button = el('button', {
            attrs: {'aria-label': 'Pay 4111', title: 'Pay 4111 1111'},
            innerText: 'Pay',
        });
        el('span', {parent: button, attrs: {'data-elastic-replay': 'mask'}});
        assert.strictEqual(resolveClickName(button, MASKED), undefined);
    });

    test('no title when the text is held back by a field inside the clicked one', () => {
        const button = el('button', {
            attrs: {title: 'Pay 4111 1111'},
            innerText: 'Pay',
        });
        el('input', {parent: button, attrs: {type: 'text'}});
        assert.strictEqual(resolveClickName(button, AUTO), undefined);
    });

    test('no label inside a configured selector', () => {
        const region = el('div', {attrs: {'data-private': '1'}});
        const link = el('a', {
            parent: region,
            attrs: {href: '/profile'},
            innerText: 'Jane Doe',
        });
        const options = {
            mode: /** @type {const} */ ('auto'),
            maskedSelector: '[data-private="1"]',
        };
        assert.strictEqual(resolveClickName(link, options), undefined);
    });

    test('data-elastic-replay="ignore" does not count as masked', () => {
        const region = el('div', {attrs: {'data-elastic-replay': 'ignore'}});
        const button = el('button', {parent: region, innerText: 'Save'});
        assert.deepStrictEqual(resolveClickName(button, MASKED), {
            name: 'Save',
            source: 'text',
        });
    });

    test('labels are used without a masked selector', () => {
        const button = el('button', {innerText: 'Save'});
        assert.deepStrictEqual(resolveClickName(button, AUTO), {
            name: 'Save',
            source: 'text',
        });
    });
});
