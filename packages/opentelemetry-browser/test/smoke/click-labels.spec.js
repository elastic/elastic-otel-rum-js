/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from './test-utils';

const FIXTURE = '/fixtures/use-click-labels.html';
const CLICK = 'browser.user_action.click';
const NAME = 'browser.user_action.name';
const SOURCE = 'browser.user_action.name_source';

/**
 * Clicks the elements, one after another, and returns the name of each click.
 * @param {import('@playwright/test').Page} page
 * @param {string[]} selectors
 * @param {Record<string, any>} [config]
 * @returns {Promise<Record<string, {name: unknown, source: unknown, selector: unknown}>>}
 */
async function clickAll(page, selectors, config = {}) {
    const collector = createCollector(page);
    const query = encodeURIComponent(JSON.stringify(config));
    await page.goto(`${FIXTURE}?config=${query}`);
    await page.waitForFunction(() => globalThis.edotBrowser);

    for (const selector of selectors) {
        await page.click(selector);
    }

    const logs = await collector.getLogs();
    const clicks = logs.filter((l) => l.eventName === CLICK);
    expect(clicks).toHaveLength(selectors.length);

    /** @type {Record<string, {name: unknown, source: unknown, selector: unknown}>} */
    const byClick = {};
    clicks.forEach((log, i) => {
        byClick[selectors[i]] = {
            name: log.attributes[NAME],
            source: log.attributes[SOURCE],
            selector: log.attributes['browser.css_selector'],
        };
    });
    return byClick;
}

test('names a click with the value of data-otel-action', async ({page}) => {
    const names = await clickAll(page, ['#explicit', '#wrapped .icon']);

    expect(names['#explicit']).toMatchObject({
        name: 'checkout-start',
        source: 'attribute',
        selector: '#explicit',
    });
    // The icon is the click target, the button holds the name
    expect(names['#wrapped .icon']).toMatchObject({
        name: 'add-to-cart',
        source: 'attribute',
    });
});

test('caps an explicit name at 128 characters', async ({page}) => {
    const names = await clickAll(page, ['#long-explicit']);
    expect(names['#long-explicit'].name).toStrictEqual('e'.repeat(128));
    expect(names['#long-explicit'].source).toStrictEqual('attribute');
});

test('labels a click from the aria-label, the text or the title', async ({
    page,
}) => {
    const names = await clickAll(page, [
        '#aria',
        '#text',
        '#title',
        '#link',
        '#role-tab',
        '#submit',
    ]);

    expect(names['#aria']).toMatchObject({
        name: 'Close dialog',
        source: 'label',
    });
    expect(names['#text']).toMatchObject({
        name: 'Place order',
        source: 'text',
    });
    expect(names['#title']).toMatchObject({
        name: 'Open menu',
        source: 'label',
    });
    expect(names['#link']).toMatchObject({name: 'Cart (3)', source: 'text'});
    expect(names['#role-tab']).toMatchObject({
        name: 'Overview',
        source: 'text',
    });
    expect(names['#submit']).toMatchObject({name: 'Send', source: 'text'});
});

test('cuts a long text label to 64 characters', async ({page}) => {
    const names = await clickAll(page, ['#long-text']);
    expect(names['#long-text'].name).toStrictEqual(`${'t'.repeat(63)}\u2026`);
    expect(names['#long-text'].source).toStrictEqual('text');
});

test('uses the selector when the element is not interactive or is a field', async ({
    page,
}) => {
    const names = await clickAll(page, [
        '#plain',
        '#field',
        '#password',
        '#icon-only',
    ]);

    for (const [id, selector] of [
        ['#plain', '#plain'],
        ['#field', '#field'],
        ['#password', '#password'],
        ['#icon-only', '#icon-only'],
    ]) {
        expect(names[id]).toMatchObject({name: selector, source: 'selector'});
    }
});

test('gives no label from replay masked or blocked elements', async ({
    page,
}) => {
    const names = await clickAll(page, [
        '#masked',
        '#blocked-explicit',
        '#partly-masked',
        '#ignored',
    ]);

    expect(names['#masked']).toMatchObject({
        name: '#masked',
        source: 'selector',
    });
    // The developer wrote the name on purpose
    expect(names['#blocked-explicit']).toMatchObject({
        name: 'reveal-card',
        source: 'attribute',
    });
    expect(names['#partly-masked']).toMatchObject({
        name: '#partly-masked',
        source: 'selector',
    });
    // `ignore` only affects input events, so it does not hide a label
    expect(names['#ignored']).toMatchObject({name: 'Save', source: 'text'});
});

test('respects the selectors configured for replay masking, with replay off', async ({
    page,
}) => {
    const names = await clickAll(page, ['#configured'], {
        replay: {privacy: {maskTextSelector: '.private'}},
    });
    expect(names['#configured']).toMatchObject({
        name: '#configured',
        source: 'selector',
    });
});

test('with clickLabels "attribute-only" only data-otel-action names a click', async ({
    page,
}) => {
    const names = await clickAll(page, ['#explicit', '#text', '#aria'], {
        clickLabels: 'attribute-only',
    });

    expect(names['#explicit']).toMatchObject({
        name: 'checkout-start',
        source: 'attribute',
    });
    expect(names['#text']).toMatchObject({name: '#text', source: 'selector'});
    expect(names['#aria']).toMatchObject({name: '#aria', source: 'selector'});
});

test('names a click even when a page listener stops the propagation', async ({
    page,
}) => {
    const names = await clickAll(page, ['#stopper']);
    expect(names['#stopper']).toMatchObject({
        name: 'Stops propagation',
        source: 'text',
    });
});

test('keeps the selector and the tag name of the click', async ({page}) => {
    const collector = createCollector(page);
    await page.goto(FIXTURE);
    await page.waitForFunction(() => globalThis.edotBrowser);
    await page.click('#explicit');

    const logs = await collector.getLogs();
    const [click] = logs.filter((l) => l.eventName === CLICK);
    expect(click.attributes['browser.css_selector']).toStrictEqual('#explicit');
    expect(click.attributes['browser.tag_name']).toStrictEqual('BUTTON');
});
