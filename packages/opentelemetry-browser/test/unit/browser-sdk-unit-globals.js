/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {installUnitTestGlobals} from './session-utils.js';

let installed = false;

/**
 * Globals required before importing {@link ../../lib/sdk/sdk-factory.js} in Node
 * (context manager touches `XMLHttpRequest` at module load).
 */
export function installBrowserSdkUnitGlobals() {
    if (installed) {
        return;
    }
    installUnitTestGlobals();
    if (!globalThis.navigator) {
        // @ts-expect-error - test stub for detectResource()
        globalThis.navigator = {
            userAgent:
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        };
    }
    if (!globalThis.XMLHttpRequestEventTarget) {
        class XMLHttpRequestEventTarget {}
        // @ts-expect-error - test stub
        globalThis.XMLHttpRequestEventTarget = XMLHttpRequestEventTarget;
    }
    if (!globalThis.XMLHttpRequest) {
        class XMLHttpRequest extends globalThis.XMLHttpRequestEventTarget {}
        // @ts-expect-error - test stub
        globalThis.XMLHttpRequest = XMLHttpRequest;
    }
    installed = true;
}
