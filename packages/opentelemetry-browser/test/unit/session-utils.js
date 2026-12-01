/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import nodeCrypto from 'node:crypto';

import {diag, DiagLogLevel} from '@opentelemetry/api';

import {SessionManager} from '../../lib/session/manager.js';
import {SESSION_STORAGE_KEY} from '../../lib/session/storage.js';

export const UUID_V4 =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** @type {WeakSet<object>} */
const mockWindows = new WeakSet();

/**
 * Node unit tests have no `window`; session storage sync attaches listeners here.
 */
export function ensureSessionStorageWindow() {
    if (!globalThis.crypto) {
        globalThis.crypto = nodeCrypto.webcrypto;
    }
    const existing = globalThis.window;
    // @ts-ignore
    if (existing?.addEventListener && mockWindows.has(existing)) {
        return existing;
    }
    /** @type {Map<string, Set<EventListener>>} */
    const listeners = new Map();
    const win = {
        crypto: globalThis.crypto,
        addEventListener(
            /** @type {string} */ type,
            /** @type {EventListener} */ fn
        ) {
            let set = listeners.get(type);
            if (!set) {
                set = new Set();
                listeners.set(type, set);
            }
            set.add(fn);
        },
        removeEventListener(
            /** @type {string} */ type,
            /** @type {EventListener} */ fn
        ) {
            listeners.get(type)?.delete(fn);
        },
        dispatchEvent(/** @type {Event} */ event) {
            const set = listeners.get(event.type);
            set?.forEach((fn) => fn(/** @type {Event} */ (event)));
            return true;
        },
    };
    mockWindows.add(win);
    globalThis.window = /** @type {Window & typeof globalThis} */ (win);
    return win;
}

/**
 * @param {import('./session-utils.js').MemoryStorage} sessionStorage
 * @param {string | null} [newValue]
 * @param {string | null} [oldValue]
 */
export function dispatchSessionStorage(
    sessionStorage,
    newValue,
    oldValue = null
) {
    const win = ensureSessionStorageWindow();
    win.dispatchEvent({
        type: 'storage',
        // @ts-ignore
        key: SESSION_STORAGE_KEY,
        newValue,
        oldValue,
        storageArea: sessionStorage,
    });
}

export class MemoryStorage {
    constructor() {
        /** @type {Map<string, string>} */
        this.map = new Map();
        this.failWrites = false;
    }
    get length() {
        return this.map.size;
    }
    clear() {
        this.map.clear();
    }
    /** @param {number} i */
    key(i) {
        return [...this.map.keys()][i] ?? null;
    }
    /** @param {string} k */
    getItem(k) {
        return this.map.get(k) ?? null;
    }
    /** @param {string} k @param {string} v */
    setItem(k, v) {
        if (this.failWrites) {
            throw new Error('QuotaExceededError');
        }
        this.map.set(k, v);
    }
    /** @param {string} k */
    removeItem(k) {
        this.map.delete(k);
    }
}

/**
 * Browser-like globals for Node unit tests (`crypto`, `window`, web storage).
 * Idempotent; safe to call from individual specs or from `setup()`.
 */
export function installUnitTestGlobals() {
    if (!globalThis.crypto) {
        globalThis.crypto = nodeCrypto.webcrypto;
    }
    ensureSessionStorageWindow();
    if (!globalThis.localStorage) {
        globalThis.localStorage = new MemoryStorage();
    }
    if (!globalThis.sessionStorage) {
        globalThis.sessionStorage = new MemoryStorage();
    }
}

/**
 * @param {Partial<import('../../lib/session/manager.js').SessionManagerOptions>} [opts]
 */
export function setup(opts = {}) {
    installUnitTestGlobals();
    const clock = {now: 1_000_000};
    /** @type {import('../../lib/session/state.js').SessionInfo[]} */
    const started = [];
    const sessionStorage = new MemoryStorage();
    const tabStorage = new MemoryStorage();
    /** @type {{fn: () => void, at: number, cleared: boolean}[]} */
    const pending = [];
    const timers = {
        /** @param {() => void} fn @param {number} ms */
        setTimeout(fn, ms) {
            const timer = {fn, at: clock.now + ms, cleared: false};
            pending.push(timer);
            return timer;
        },
        /** @param {{cleared: boolean}} timer */
        clearTimeout(timer) {
            timer.cleared = true;
        },
    };
    /** Moves the clock and runs the timers that became due. */
    const advance = (/** @type {number} */ ms) => {
        const target = clock.now + ms;
        for (;;) {
            const due = pending
                .filter((t) => !t.cleared && t.at <= target)
                .sort((a, b) => a.at - b.at)[0];
            if (!due) {
                break;
            }
            due.cleared = true;
            clock.now = Math.max(clock.now, due.at);
            due.fn();
        }
        clock.now = target;
    };
    const activeTimers = () => pending.filter((t) => !t.cleared);
    const create = (/** @type {MemoryStorage} */ tab = tabStorage) => {
        const manager = new SessionManager({
            sessionStorage,
            tabStorage: tab,
            inactivityTimeout: 60,
            maxDuration: 600,
            now: () => clock.now,
            timers,
            ...opts,
        });
        // What the SDK does to report `session.start` once
        manager.addObserver({
            onSessionStarted: (s) => {
                if (manager.isCreatedHere(s.id)) {
                    started.push(s);
                }
            },
        });
        return manager;
    };
    /** Like production, where `start()` runs right after creation. */
    const createStarted = (/** @type {MemoryStorage} */ tab = tabStorage) => {
        const manager = create(tab);
        manager.start();
        return manager;
    };
    return {
        clock,
        started,
        sessionStorage,
        tabStorage,
        create,
        createStarted,
        advance,
        activeTimers,
    };
}

/**
 * Records observer calls as `started:<id>` / `ended:<id>` strings.
 * @param {SessionManager} manager
 */
export function observe(manager) {
    /** @type {string[]} */
    const calls = [];
    /** @type {(import('../../lib/session/state.js').SessionInfo | undefined)[]} */
    const previous = [];
    const unsubscribe = manager.addObserver({
        onSessionStarted: (s, p) => {
            calls.push(`started:${s.id}`);
            previous.push(p);
        },
        onSessionEnded: (s) => calls.push(`ended:${s.id}`),
    });
    return {calls, previous, unsubscribe};
}

/**
 * @param {() => void} fn
 * @returns {string[]} warnings emitted by `fn`
 */
export function captureWarnings(fn) {
    /** @type {string[]} */
    const warnings = [];
    diag.setLogger(
        {
            warn: (msg) => warnings.push(msg),
            error() {},
            info() {},
            debug() {},
            verbose() {},
        },
        {logLevel: DiagLogLevel.WARN, suppressOverrideMessage: true}
    );
    try {
        fn();
    } finally {
        diag.disable();
    }
    return warnings;
}
