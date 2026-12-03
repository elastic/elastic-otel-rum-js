/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {diag, DiagLogLevel} from '@opentelemetry/api';

/** Captures `diag.warn` calls while `fn` runs. */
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
        {logLevel: DiagLogLevel.WARN}
    );
    try {
        fn();
    } finally {
        diag.disable();
    }
    return warnings;
}

/** Minimal span / log record that records attributes. */
export function fakeRecord() {
    /** @type {Record<string, any>} */
    const attributes = {};
    return {
        attributes,
        setAttributes(/** @type {Record<string, any>} */ attrs) {
            Object.assign(attributes, attrs);
        },
    };
}
