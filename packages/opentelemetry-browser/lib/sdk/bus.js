/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag} from '@opentelemetry/api';

/** @typedef {import('../session/state.js').SessionInfo} SessionInfo */

/**
 * @typedef {{
 *   'session:start': (current: SessionInfo, previous?: SessionInfo) => void;
 *   'session:end': (session: SessionInfo) => void;
 *   'session:activity': (detail: {type: string}) => void;
 * }} SdkBusEvents
 */

/**
 * @template {keyof SdkBusEvents} EventName
 * @typedef {SdkBusEvents[EventName]} SdkBusHandler
 */

/**
 * @typedef {Object} SdkBus
 * @property {<EventName extends keyof SdkBusEvents>(eventName: EventName, handler: SdkBusHandler<EventName>) => () => void} subscribe
 * @property {<EventName extends keyof SdkBusEvents>(eventName: EventName, ...args: Parameters<SdkBusHandler<EventName>>) => void} publish
 * @property {() => void} clear
 */

/**
 * @returns {SdkBus}
 */
export function createSdkBus() {
    /** @type {Map<keyof SdkBusEvents, Set<Function>>} */
    const listeners = new Map();

    return {
        subscribe(eventName, handler) {
            let set = listeners.get(eventName);
            if (!set) {
                set = new Set();
                listeners.set(eventName, set);
            }
            set.add(handler);
            return () => {
                set?.delete(handler);
            };
        },
        publish(eventName, ...args) {
            const set = listeners.get(eventName);
            if (!set) {
                return;
            }
            for (const handler of [...set]) {
                try {
                    handler(...args);
                } catch (err) {
                    diag.warn(`SDK bus handler failed for "${eventName}"`, err);
                }
            }
        },
        clear() {
            listeners.clear();
        },
    };
}
