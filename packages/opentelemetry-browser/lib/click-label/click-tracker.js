/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
    ATTR_BROWSER_PAGE_X,
    ATTR_BROWSER_PAGE_Y,
    ATTR_BROWSER_TAG_NAME,
} from '../semconv.js';

// Same events the `user-action` instrumentation reports
const CLICK_EVENTS = ['click', 'auxclick', 'contextmenu'];

/**
 * @typedef {Object} ClickTracker
 * @property {() => void} start
 * @property {() => void} stop
 * @property {(attributes: import('@opentelemetry/api').Attributes) => Element | undefined} targetOf
 *  Returns the element behind a click log record, or undefined when the
 *  record does not belong to the click being dispatched.
 */

/**
 * Remembers the element of the click being dispatched.
 *
 * The `user-action` instrumentation reports a click from a capture listener on
 * `document`, and the log record only carries a CSS selector. A capture
 * listener on `window` runs before it, so the element is known by the time the
 * record is emitted.
 *
 * @returns {ClickTracker}
 */
export function createClickTracker() {
    /** @type {{element: Element, pageX: number, pageY: number} | undefined} */
    let current;
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let timer;

    const forget = () => {
        current = undefined;
        if (timer !== undefined) {
            clearTimeout(timer);
            timer = undefined;
        }
    };

    /** @param {Event} event */
    const onClick = (event) => {
        const {target} = event;
        forget();
        if (
            !isElement(target) ||
            !('pageX' in event && typeof event.pageX === 'number') ||
            !('pageY' in event && typeof event.pageY === 'number')
        ) {
            return;
        }
        const entry = {element: target, pageX: event.pageX, pageY: event.pageY};
        current = entry;
        // The dispatch is synchronous, so the click is over by the next task.
        // This also drops the reference when a listener stops the propagation.
        timer = setTimeout(() => {
            if (current === entry) {
                forget();
            }
        }, 0);
    };

    return {
        start() {
            for (const type of CLICK_EVENTS) {
                globalThis.window?.addEventListener(type, onClick, true);
            }
        },
        stop() {
            for (const type of CLICK_EVENTS) {
                globalThis.window?.removeEventListener(type, onClick, true);
            }
            forget();
        },
        targetOf(attributes) {
            if (!current) {
                return undefined;
            }
            const {element, pageX, pageY} = current;
            // A record of another click, for example one dispatched by a
            // script from a listener, must not get this element's name
            const sameClick =
                attributes[ATTR_BROWSER_TAG_NAME] === element.tagName &&
                attributes[ATTR_BROWSER_PAGE_X] === pageX &&
                attributes[ATTR_BROWSER_PAGE_Y] === pageY;
            if (!sameClick) {
                return undefined;
            }
            // The click has its record: the element is not needed any more
            forget();
            return element;
        },
    };
}

/**
 * @param {EventTarget | null} target
 * @returns {target is Element}
 */
function isElement(target) {
    return (
        typeof target === 'object' &&
        target !== null &&
        'closest' in target &&
        typeof target.closest === 'function'
    );
}
