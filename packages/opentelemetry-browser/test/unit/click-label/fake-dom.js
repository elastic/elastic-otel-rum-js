/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The unit tests run in Node without a DOM. This stub implements the part of
 * `Element` the click label code uses, and the selector forms it uses: a tag,
 * `[attr]`, `[attr="v"]`, `[attr~="v"]` and `:not(list)`.
 */

/**
 * @param {string} list
 * @returns {string[]}
 */
function splitSelectorList(list) {
    /** @type {string[]} */
    const parts = [];
    let depth = 0;
    let current = '';
    for (const char of list) {
        if (char === '(') {
            depth += 1;
        } else if (char === ')') {
            depth -= 1;
        }
        if (char === ',' && depth === 0) {
            parts.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    parts.push(current.trim());
    return parts.filter(Boolean);
}

/**
 * @param {FakeElement} node
 * @param {string} simple
 */
function matchesSimple(node, simple) {
    let rest = simple;
    const tag = rest.match(/^[a-z][a-z0-9-]*/i);
    if (tag) {
        if (node.localName !== tag[0].toLowerCase()) {
            return false;
        }
        rest = rest.slice(tag[0].length);
    }
    while (rest.length > 0) {
        const attribute = rest.match(
            /^\[([\w-]+)(?:(~?=)"((?:[^"\\]|\\.)*)")?\]/
        );
        if (attribute) {
            const [whole, name, operator, value] = attribute;
            const actual = node.getAttribute(name);
            if (actual === null) {
                return false;
            }
            if (operator === '=' && actual !== value) {
                return false;
            }
            if (operator === '~=' && !actual.split(/\s+/).includes(value)) {
                return false;
            }
            rest = rest.slice(whole.length);
            continue;
        }
        const not = rest.match(/^:not\(([^)]*)\)/);
        if (not) {
            if (matchesList(node, not[1])) {
                return false;
            }
            rest = rest.slice(not[0].length);
            continue;
        }
        throw new Error(`Unsupported selector in fake DOM: ${simple}`);
    }
    return true;
}

/**
 * @param {FakeElement} node
 * @param {string} list
 */
function matchesList(node, list) {
    return splitSelectorList(list).some((simple) =>
        matchesSimple(node, simple)
    );
}

export class FakeElement {
    /**
     * @param {string} localName
     * @param {{attrs?: Record<string, string>, text?: string, innerText?: string}} [options]
     */
    constructor(localName, {attrs = {}, text = '', innerText} = {}) {
        this.localName = localName;
        this.tagName = localName.toUpperCase();
        this._attrs = new Map(Object.entries(attrs));
        this.textContent = text;
        if (innerText !== undefined) {
            this.innerText = innerText;
        }
        /** @type {FakeElement | null} */
        this.parentElement = null;
        /** @type {FakeElement[]} */
        this.children = [];
    }

    /**
     * @param {FakeElement} child
     * @returns {FakeElement} the child
     */
    append(child) {
        child.parentElement = this;
        this.children.push(child);
        return child;
    }

    /** @param {string} name */
    getAttribute(name) {
        return this._attrs.get(name) ?? null;
    }

    /** @param {string} selector */
    closest(selector) {
        /** @type {FakeElement | null} */
        let node = this;
        while (node) {
            if (matchesList(node, selector)) {
                return node;
            }
            node = node.parentElement;
        }
        return null;
    }

    /** @param {string} selector */
    querySelector(selector) {
        for (const child of this.children) {
            if (matchesList(child, selector)) {
                return child;
            }
            const nested = child.querySelector(selector);
            if (nested) {
                return nested;
            }
        }
        return null;
    }
}

/**
 * Creates an element, nested in `parent` when given.
 * @param {string} localName
 * @param {ConstructorParameters<typeof FakeElement>[1] & {parent?: FakeElement}} [options]
 * @returns {FakeElement}
 */
export function el(localName, {parent, ...options} = {}) {
    const element = new FakeElement(localName, options);
    parent?.append(element);
    return element;
}
