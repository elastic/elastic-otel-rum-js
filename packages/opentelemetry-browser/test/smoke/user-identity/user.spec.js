/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from '../test-utils';

const FIXTURE = '/fixtures/use-navigation-timing.html';

/**
 * Clicks the page and returns the attributes of the resulting click log.
 * @param {import('@playwright/test').Page} page
 * @param {import('../test-utils').Collector} collector
 */
async function clickAndGetAttributes(page, collector) {
    collector.clear();
    await page.click('h1');
    /** @type {import('../test-utils').CollectedLog | undefined} */
    let click;
    await expect
        .poll(async () => {
            click = (await collector.getLogs()).find(
                (l) => l.eventName === 'browser.user_action.click'
            );
            return click;
        })
        .toBeDefined();
    return click?.attributes ?? {};
}

test('should add user attributes to telemetry after setUser until clearUser', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);

    const anonymous = await clickAndGetAttributes(page, collector);
    expect(anonymous['user.id']).toBeUndefined();

    await page.evaluate(() =>
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setUser({
            id: 'u-1',
            email: 'ada@example.com',
            name: 'Ada Lovelace',
            account: 'acme',
            attributes: {plan: 'premium'},
        })
    );
    const identified = await clickAndGetAttributes(page, collector);
    expect(identified['user.id']).toStrictEqual('u-1');
    expect(identified['user.email']).toStrictEqual('ada@example.com');
    expect(identified['user.full_name']).toStrictEqual('Ada Lovelace');
    expect(identified['elastic.user.account']).toStrictEqual('acme');
    expect(identified['elastic.user.attributes.plan']).toStrictEqual('premium');

    // @ts-expect-error - global propety set by the SDK
    await page.evaluate(() => globalThis.edotBrowser.clearUser());
    const cleared = await clickAndGetAttributes(page, collector);
    expect(cleared['user.id']).toBeUndefined();
    expect(cleared['user.email']).toBeUndefined();
    expect(cleared['elastic.user.attributes.plan']).toBeUndefined();
});

test('should not apply setUser from a second startBrowserSdk handle', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);

    await page.evaluate(() =>
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setUser({id: 'u-1', email: 'a@example.com'})
    );
    const before = await clickAndGetAttributes(page, collector);
    expect(before['user.id']).toStrictEqual('u-1');

    await page.evaluate(() =>
        globalThis.startBrowserSdk({}).setUser({id: 'u-2'})
    );
    const after = await clickAndGetAttributes(page, collector);
    expect(after['user.id']).toStrictEqual('u-1');
    expect(after['user.email']).toStrictEqual('a@example.com');
});

test('should add custom attributes after setAttributes until clearAttributes', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);

    await page.evaluate(() =>
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setAttributes({
            brand: 'acme-outlet',
            region: 'eu-west',
        })
    );
    const tagged = await clickAndGetAttributes(page, collector);
    expect(tagged['elastic.attributes.brand']).toStrictEqual('acme-outlet');
    expect(tagged['elastic.attributes.region']).toStrictEqual('eu-west');
    expect(tagged['user.id']).toBeUndefined();

    await page.evaluate(() =>
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setAttributes({region: 'us-east'})
    );
    const replaced = await clickAndGetAttributes(page, collector);
    expect(replaced['elastic.attributes.brand']).toBeUndefined();
    expect(replaced['elastic.attributes.region']).toStrictEqual('us-east');

    // @ts-expect-error - global propety set by the SDK
    await page.evaluate(() => globalThis.edotBrowser.clearAttributes());
    const cleared = await clickAndGetAttributes(page, collector);
    expect(cleared['elastic.attributes.region']).toBeUndefined();
});

test('should keep identity and custom attributes across page loads of the same session', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);
    await page.evaluate(() => {
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setUser({
            id: 'u-1',
            attributes: {plan: 'premium'},
        });
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setAttributes({brand: 'acme-outlet'});
    });
    const first = await clickAndGetAttributes(page, collector);
    const sessionId = first['session.id'];

    // Reload, then another full page load of a different page
    await page.reload();
    const reloaded = await clickAndGetAttributes(page, collector);
    await page.goto('/fixtures/use-manual-instrumentation.html');
    const navigated = await clickAndGetAttributes(page, collector);

    for (const attributes of [reloaded, navigated]) {
        expect(attributes['session.id']).toStrictEqual(sessionId);
        expect(attributes['user.id']).toStrictEqual('u-1');
        expect(attributes['elastic.user.attributes.plan']).toStrictEqual(
            'premium'
        );
        expect(attributes['elastic.attributes.brand']).toStrictEqual(
            'acme-outlet'
        );
    }
});

test('should not restore cleared identity or attributes after a page load', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);
    await page.evaluate(() => {
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setUser({id: 'u-1'});
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setAttributes({brand: 'acme-outlet'});
    });
    await page.evaluate(() => {
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.clearUser();
    });
    await page.reload();
    const afterClearUser = await clickAndGetAttributes(page, collector);
    expect(afterClearUser['user.id']).toBeUndefined();
    expect(afterClearUser['elastic.attributes.brand']).toStrictEqual(
        'acme-outlet'
    );

    // @ts-expect-error - global propety set by the SDK
    await page.evaluate(() => globalThis.edotBrowser.clearAttributes());
    await page.reload();
    const afterClearAttributes = await clickAndGetAttributes(page, collector);
    expect(afterClearAttributes['elastic.attributes.brand']).toBeUndefined();
});

test('should not restore identity and attributes once the session has ended', async ({
    page,
}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);
    await page.evaluate(() => {
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setUser({id: 'u-1'});
        // @ts-expect-error - global propety set by the SDK
        globalThis.edotBrowser.setAttributes({brand: 'acme-outlet'});
    });
    const before = await clickAndGetAttributes(page, collector);

    // @ts-expect-error - global propety set by the SDK
    await page.evaluate(() => globalThis.edotBrowser.endSession());
    await page.reload();
    const after = await clickAndGetAttributes(page, collector);
    expect(after['session.id']).not.toStrictEqual(before['session.id']);
    expect(after['user.id']).toBeUndefined();
    expect(after['elastic.attributes.brand']).toBeUndefined();
});
