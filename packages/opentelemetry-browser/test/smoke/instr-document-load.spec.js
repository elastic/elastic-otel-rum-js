/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {test, expect} from '@playwright/test';
import {createCollector} from './test-utils';

test('should export document load spans', async ({page}) => {
    const collector = createCollector(page);
    await page.goto('/fixtures/use-navigation-timing.html');

    const content = await page.content();
    const traceparent = content.match(
        /<meta\s+name="traceparent"\s+content="([^"]+)"/
    )?.[1];
    const [, traceId, parentSpanId] = traceparent?.split('-') ?? [];

    const spans = await collector.getSpans();
    expect(spans.length).toEqual(1);

    const span = spans[0];
    // Since browser-instrumentation 0.13.0 the span joins the server trace from the meta tag
    expect(span.traceId).toEqual(traceId);
    expect(span.parentSpanId).toEqual(parentSpanId);
    expect(span.scope.name).toEqual(
        '@opentelemetry/browser-instrumentation/document-load'
    );
    expect(span.name).toEqual('documentLoad');
    expect(span.attributes['url.full']).toMatch(
        /\/fixtures\/use-navigation-timing\.html$/
    );
});
