/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert';
import {test} from 'node:test';

import {installBrowserSdkUnitGlobals} from './browser-sdk-unit-globals.js';

installBrowserSdkUnitGlobals();

const {createBrowserSdk} = await import('../../lib/sdk/sdk-factory.js');
const {actionFeature} = await import('../../lib/action/feature.js');

/**
 * @param {{ shutdownCalls?: { value: number } }} [opts]
 * @returns {import('../../lib/sdk/feature.js').SdkFeatureModule}
 */
function createProbeFeatureModule(opts = {}) {
    const shutdownCalls = opts.shutdownCalls ?? {value: 0};
    return {
        /** @param {import('../../lib/sdk/feature.js').BrowserSdkConfigRecord} config */
        normalizeConfig(config) {
            return {...config, __probe: true};
        },
        create(config) {
            return {
                name: 'probe',
                api: {
                    getProbeNormalized() {
                        return config.__probe === true;
                    },
                },
                components: {},
                start() {},
                shutdown() {
                    shutdownCalls.value += 1;
                },
            };
        },
    };
}

/** @type {import('../../lib/sdk/sdk-factory.js').BrowserSdkConfiguration} */
const validExport = {
    exportConfig: {url: 'http://localhost:4318'},
    logLevel: 'none',
    disableInstrumentations: [
        'document-load',
        'long-animation-frame',
        'navigation',
        'navigation-timing',
        'resource-timing',
        'fetch',
        'user-action',
        'xhr',
        'errors',
        'web-vitals',
    ],
};

test('createBrowserSdk - disabled config returns the full no-op SDK', () => {
    const start = createBrowserSdk([createProbeFeatureModule()]);
    const sdk = start({...validExport, disabled: true});

    assert.strictEqual(typeof sdk.getSession, 'function');
    assert.strictEqual(sdk.getSession(), undefined);
    assert.strictEqual(
        /** @type {Record<string, unknown>} */ (sdk).getProbeNormalized,
        undefined
    );
});

test('createBrowserSdk - invalid export config returns the no-op SDK', () => {
    const start = createBrowserSdk([createProbeFeatureModule()]);
    const sdk = start({
        exportConfig: {url: 'not-a-valid-url'},
    });

    assert.strictEqual(sdk.getSession(), undefined);
    assert.strictEqual(
        /** @type {Record<string, unknown>} */ (sdk).getProbeNormalized,
        undefined
    );
});

test('createBrowserSdk - invalid ignoreFetchUrls returns the no-op SDK', () => {
    const start = createBrowserSdk([createProbeFeatureModule()]);
    const sdk = start({
        ...validExport,
        // @ts-expect-error - testing bogus value
        ignoreFetchUrls: [123],
    });

    assert.strictEqual(sdk.getSession(), undefined);
});

test('createBrowserSdk - starts with a custom feature list and shuts down', async () => {
    const shutdownCalls = {value: 0};
    const probeFeature = createProbeFeatureModule({shutdownCalls});
    const start = createBrowserSdk([actionFeature, probeFeature]);
    const sdk = start({...validExport});

    assert.strictEqual(typeof sdk.addAction, 'function');
    assert.strictEqual(
        /** @type {Record<string, unknown>} */ (sdk).getSession,
        undefined
    );
    assert.strictEqual(
        // @ts-expect-error - API of the probe feature
        /** @type {{ getProbeNormalized: () => boolean }} */ (
            sdk
        ).getProbeNormalized(),
        true
    );

    // While the first SDK is live, another factory with valid config still gets the no-op SDK.
    const secondStart = createBrowserSdk([
        createProbeFeatureModule({shutdownCalls: {value: 0}}),
    ]);
    const secondHandle = secondStart({...validExport});
    assert.strictEqual(
        /** @type {Record<string, unknown>} */ (secondHandle)
            .getProbeNormalized,
        undefined,
        'second successful config must return the no-op SDK, not a new feature bundle'
    );
    assert.strictEqual(typeof secondHandle.getSession, 'function');
    assert.strictEqual(secondHandle.getSession(), undefined);
    assert.strictEqual(
        // @ts-expect-error - API of the probe feature
        /** @type {{ getProbeNormalized: () => boolean }} */ (
            sdk
        ).getProbeNormalized(),
        true,
        'first SDK handle must stay the live instance'
    );

    await sdk.shutdown();
    assert.strictEqual(shutdownCalls.value, 1);
});
