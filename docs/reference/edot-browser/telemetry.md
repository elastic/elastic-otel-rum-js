---
navigation_title: Metrics, traces, and logs
description: What EDOT Browser emits for each telemetry signal and known limitations.
applies_to:
  stack:
  serverless:
    observability:
  product:
    edot_browser: ga
products:
  - id: cloud-serverless
  - id: observability
  - id: edot-sdk
---

# Metrics, traces, and logs

EDOT Browser exports traces and logs to {{product.observability}} using OTLP. It does not configure the metrics signal. If you need metrics, configure them separately with the OpenTelemetry Metrics SDK.

## Metrics [metrics]

### What EDOT Browser currently emits [metrics-what-is-emitted]

EDOT Browser does not configure the OpenTelemetry MeterProvider or export metrics over OTLP. Built-in RUM data such as Core Web Vitals and page timing is emitted on the logs signal instead. Refer to [Logs](#logs) for details.

If your application needs counters, histograms, or other instruments, set up a MeterProvider and OTLP metrics export yourself (for example with `@opentelemetry/sdk-metrics` and an OTLP metrics exporter). EDOT Browser does not register a global meter provider or send data to the `/v1/metrics` path.

Ensure your reverse proxy and OTLP endpoint accept the `/v1/metrics` path when you add metrics export separately.

### Known limitations of browser-side metrics [metrics-limitations]

- Metrics are collected in the user’s browser and represent a single session or page. There is no server-side aggregation, so each export batch reflects one client’s view.
- Browsers have limited resources. High-cardinality or high-frequency metrics can affect performance and export payload size. Use caution with unbounded attributes (for example user IDs, dynamic URLs) on metrics.
- Metrics are only sent when your metrics SDK exports (for example on an interval or when the page is unloaded). Temporary or single-page sessions might produce few data points.
- Browser environments vary (device, network, extensions). Metric values might be noisier or less consistent than server-side metrics.
- Session sampling (`session.sampleRate`) applies to EDOT Browser traces and logs only. If you configure metrics separately, export continues for unsampled sessions unless you gate it in application code.

## Traces [traces]

### Context Manager [traces-context-manager]

In certain scenarios, a trace might occur asynchronously. For instance, a user interaction that initiates an HTTP request to a downstream service and subsequently updates the user interface with the service response. To maintain context across these asynchronous functions, EDOT incorporates a ContextManager that patches several asynchronous browser APIs, including:

- setTimeout
- Promise methods: then, catch, and finally
- XMLHttpRequest event handlers

This mechanism ensures that when these asynchronous operations execute, they do so within the same context that was active at the time of their scheduling. Consequently, distributed tracing and context values (such as trace IDs and spans) are accurately preserved across asynchronous boundaries in web applications.

### What EDOT Browser currently emits [traces-what-is-emitted]

EDOT Browser initializes tracing and registers instrumentations that produce spans:

- The initial HTML document load is captured as a `documentLoad` span from the `document-load` instrumentation.
- Each outgoing request using `fetch` or `XMLHttpRequest` is captured as an `external.http` span with attributes such as URL, HTTP method, and status code. These spans represent the client-side portion of the request.

Your application can also create spans with the OpenTelemetry Traces API; those spans follow the same export and session sampling rules as automatic instrumentation.

:::{note}
Long tasks no longer produce spans. EDOT Browser no longer includes the `@opentelemetry/instrumentation-long-task` instrumentation. Long main-thread jank is reported on the logs signal as `browser.long_animation_frame` records from the `long-animation-frame` instrumentation (Chromium-based browsers). Refer to [Logs](#logs).
:::

In 0.4 and later, navigation timing, resource timing, user actions (clicks), and in-page navigation are exported on the logs signal instead of as those former span types. From 1.0.0, a `documentLoad` span covers the initial document load on the traces signal again (it was removed in 0.4 and restored in 1.0.0). Refer to [Logs](#logs) for details on each record type. If you're upgrading, refer to [EDOT Browser breaking changes](../../release-notes/breaking-changes.md) for the affected instrumentation keys and migration steps.

When your backend is instrumented with OpenTelemetry and trace context (trace ID, span ID) is propagated in HTTP headers, the browser’s `external.http` span and the backend spans appear in the same trace, giving you end-to-end visibility in Discover and Service Maps. Refer to [What to expect in {{kib}}](setup.md#what-to-expect-in-kibana) for how these traces appear in the Observability app.

### Known limitations of browser-side traces [traces-limitations]

- Frontend-to-backend trace continuity depends on your backend and HTTP client propagating the W3C Trace Context headers. If propagation is not configured, browser and backend spans appear as separate traces.
- Only requests that go through the instrumented `fetch` and `XMLHttpRequest` APIs are captured. Requests made by other mechanisms (for example some third-party scripts, WebSockets, or non-instrumented clients) do not produce spans unless you add custom instrumentation.
- User actions no longer produce spans, so subsequent `fetch` and `XMLHttpRequest` spans are no longer grouped under a parent click span in the trace view. To correlate network activity with a user action, use the `browser.user_action.click` log records described in [Logs](#logs).
- Session-level sampling is applied in the browser via `session.sampleRate`. Entire sessions are either recorded or not; unsampled sessions do not export spans, including spans from the OpenTelemetry Traces API. High traffic can still lead to large trace volume for sampled sessions, so configure `session.sampleRate` appropriately. Refer to [session sampling](configuration.md#otel_browser_session-sampling).
- Traces are tied to the page. Cross-tab or cross-origin flows might not form a single trace unless you implement custom context propagation.


Also current limitation of the Context Manager, and other implementations, is the unavailability of [AsyncContext](https://github.com/tc39/proposal-async-context/tree/master) in browsers, which prevents the preservation of context when utilizing the async/await syntax. Should this situation arise, developers may use tools such as Babel to down-compile their code, transforming it into Promise-based code.

:::{note}
Full feature parity with classic Elastic {{product.apm}} RUM agents for tracing (for example, certain automatic instrumentations or span types) is not available.
:::

## Logs [logs]

### What EDOT Browser currently emits [logs-what-is-emitted]

EDOT Browser configures the LoggerProvider automatically. Several instrumentations emit structured log records without any additional setup, and your application can emit its own log records using the OpenTelemetry Logs API. All log records are exported over OTLP to the `/v1/logs` path.

Automatic log records include:

- **User actions**: Click events are captured as `browser.user_action.click` log records, with a readable name in `browser.user_action.name`. Refer to [Click names](#click-names). This replaces the former user interaction spans.
- **Navigation**: Initial page loads and in-page (SPA) navigations are captured as `browser.navigation` log records.
- **Page and resource timing**: Navigation timing and resource timing are captured as log records, alongside the `documentLoad` span described in [Traces](#traces).
- **Long animation frames**: Long main-thread jank is captured as `browser.long_animation_frame` log records from the `long-animation-frame` instrumentation (Chromium-based browsers).
- **Core Web Vitals**: Core Web Vitals (for example LCP, CLS, and INP) are captured as log records, with the measurements in `browser.web_vital.*` attributes. The values are aggregated in {{product.observability}} rather than in the browser.
- **Errors**: Uncaught errors and unhandled promise rejections are captured as `exception` log records.
- **Frustration signals**: Rage, dead, and error clicks are captured as `elastic.frustration.*` log records. Refer to [Frustration signals](#frustration-signals).
- **Session replay (experimental)**: When enabled via the replay bundle, rrweb DOM events are captured as `elastic.replay.event` log records and segment metadata as `elastic.replay.start`, under scope `@elastic/opentelemetry-browser/replay`. Refer to [Session replay](#session-replay).

In addition, your application can emit its own records:

- **Application logs**: Your application code can obtain a logger from the OpenTelemetry API and emit log records (severity, body, attributes).
- **Resource and context**: Log records are associated with the same resource (for example service name) and can optionally be linked to the active trace context, so you can correlate logs with traces in {{product.observability}}.

### Known limitations of browser-side logs [logs-limitations]

- Logs are buffered in the browser and sent on the export cycle. High log volume can increase memory use and export payload size, and might affect page performance. All exported log records—including automatic instrumentation and logs from the OpenTelemetry Logs API—follow the session sampling decision configured with `session.sampleRate`. Prefer lowering the session sample rate or severity filtering for noisy logs.
- As with metrics, logs reflect a single client session. You do not get centralized log aggregation in the browser, that happens in {{product.observability}} after export.
- Logs that are not exported before the user navigates away or closes the tab might be lost unless the SDK supports a reliable flush (for example on `beforeunload`). Be aware that some log data might not reach the backend in edge cases.

:::{note}
Automatic capture of `console` methods (for example `console.log`, `console.error`) is not provided by EDOT Browser. To send application logs to {{product.observability}}, use the OpenTelemetry Logs API from your application code. Automatic console instrumentation might be considered in the future.
:::

## Screen and viewport dimensions [screen-and-viewport]

EDOT Browser adds raw numeric dimensions in CSS pixels, without device-pixel-ratio scaling or size buckets, to every span and log record:

| Attribute | Source and capture time |
|-----------|-------------------------|
| `browser.screen.width` | `window.screen.width` when the span starts or the log record is emitted. |
| `browser.screen.height` | `window.screen.height` when the span starts or the log record is emitted. |
| `browser.viewport.width` | `window.innerWidth` when the span starts or the log record is emitted. |
| `browser.viewport.height` | `window.innerHeight` when the span starts or the log record is emitted. |

Screen dimensions describe the device display. Viewport dimensions describe the page's layout viewport, including scrollbars. Each record carries the dimensions at the moment it was created, so resizing, rotation, or moving to another display shows up on the next record and earlier records keep their original values. Dimensions are not resource attributes because they can change during a session. Missing, non-finite, and non-positive dimensions are omitted.

These attribute names are EDOT extensions and are not yet part of the OpenTelemetry semantic conventions. Use the numeric attributes for range filters and breakdowns. Prefer viewport width when comparing responsive layouts; use screen width to compare device displays. Choose ranges appropriate for your application rather than relying on SDK-defined phone, tablet, or desktop buckets.

Screen dimensions can contribute to browser fingerprinting. EDOT Browser has no option to turn this collection off. If you send telemetry through an OpenTelemetry Collector, you can drop these attributes there.

## Sessions [sessions]

EDOT Browser groups telemetry from the same user into sessions. For **sampled** sessions, exported spans and log records include these attributes (whether from automatic instrumentation or your application code):

- `session.id`: a random UUID shared by all tabs and windows of the application. It survives page reloads.
- `session.previous_id`: the `session.id` of the session that ended right before the current one, when it started less than 24 hours ago.
- `session.sampling_rate`: the configured `session.sampleRate` for this session. Use it in backends to weight or correct metrics when sampling is below 100%.
- `session.sequence`: a counter that grows with every span and log record of the session, starting at 1. Use it to order signals that share a timestamp or arrive out of order, and to spot gaps. It is shared by all tabs of the session and starts over when the session rotates. This attribute is an Elastic extension and is not part of the OpenTelemetry semantic conventions.
- `browser.tab.id`: a random UUID for the current tab or window. It survives page reloads within the same tab. This attribute is not part of the OpenTelemetry semantic conventions yet.

A `session.start` log record is emitted when a new **sampled** session starts. It is not emitted for sampled-out sessions.

The sampling decision is fixed for the lifetime of a session until it rotates (inactivity timeout, maximum duration, or invalid stored session data). Refer to [session details](configuration.md#otel_browser_session-details) to change timeouts and the sample rate.

A session ends after a period without user activity (30 minutes by default) or when it reaches its maximum duration (4 hours by default). Refer to [session details](configuration.md#otel_browser_session-details) to change these values. Applications can also end it, for example on logout. Refer to [End a session](configuration.md#otel_browser_session-end).

Session attributes are not added to metrics. If you configure metrics separately, avoid attaching high-cardinality session attributes to metric points.

### Known limitations of sessions [sessions-limitations]

- Sessions are stored in `localStorage` and tab identifiers in `sessionStorage`. If web storage is not available (for example storage is blocked for the site), EDOT Browser does not add session attributes, since they would not persist across page reloads.
- Duplicating a tab copies its `sessionStorage`, so the duplicated tab reports the same `browser.tab.id` as the original one.
- Only user activity extends the session (by default `pointerdown`, `keydown`, `scroll`, and `wheel`, plus a tab becoming visible). Telemetry produced while the user is idle, such as background requests, does not.
- After a session expires or is ended by the application, telemetry carries `browser.tab.id` but no `session.id` until the next user interaction starts a new session. The same happens when `localStorage` is cleared, and the new session has no `session.previous_id`.
- Loading a page counts as activity. A page that reloads itself with no user present, such as a wall dashboard, keeps its session until the maximum duration.
- `session.sequence` is kept in `localStorage`, which cannot be updated atomically. Two tabs emitting at the same instant can report the same value, so treat the counter as an ordering aid, not as a unique key.
- If the device clock moves back by more than 5 minutes, the stored session is treated as expired.
- Sampled-out sessions do not export traces or logs. Metrics emitted through the OpenTelemetry API in application code are not gated by session sampling.
- When `session.sampleRate` is below `1` and there is no active session (it expired and the user has not interacted since), spans and logs are not exported, because there is no sampling decision for them.

## Page routes [page-routes]

Full URLs are a poor way to group pages: `/product/123` and `/product/456?ref=ad` are the same page for your users. EDOT Browser adds the route of the current page to spans and log records as the `url.template` attribute (for example `/product/{id}`), so you can aggregate telemetry such as Core Web Vitals, errors, or navigations per page.

By default, the route is inferred from the URL by replacing ID-like path segments with `{id}` and dropping the query string. Hash-based client routers (`#/` or `#!/`) are included in the inferred route; plain fragment anchors are not. Use the `pageRoute` configuration or the `setPageRoute` method of the SDK to provide the routes your application knows. Refer to [`pageRoute` details](configuration.md#otel_browser_pageRoute-details).

Page routes are not added to metrics to avoid high-cardinality attributes.

### Known limitations of page routes [page-routes-limitations]

- The route is the one of the page displayed when the span starts or the log record is emitted. Telemetry reported after an in-page navigation, such as Core Web Vitals, gets the route of the new page.
- Inferred routes only replace numbers, UUIDs, hashes, and ULIDs. Other dynamic segments such as slugs are kept, and segments such as years are replaced with `{id}`.
- Spans that already have a `url.template` attribute keep their value. Client spans, such as `fetch` and `XMLHttpRequest` requests, don't get the page route, since on them `url.template` is the template of the request URL. Resource timing log records (`browser.resource_timing`) don't get it either, since they also describe a request.
- A route passed to `setPageRoute` before the router updates the URL is discarded when the path or hash route changes. Query-string updates and plain in-page anchors keep an override until the path changes.
- `setPageRoute` is only available on the SDK returned when EDOT Browser starts successfully. The route of the page where it starts comes from `pageRoute.resolver` (or inference when `resolver` is omitted). If `startBrowserSdk` is called more than once, later calls return a no-op SDK and `setPageRoute` on that object has no effect, the same as `setUser` and the session API.
- After `sdk.shutdown()`, `setPageRoute` has no effect.

## User identity [user-identity]

Spans and log records can carry the identity of the signed-in user. Call `setUser` on the object returned by `startBrowserSdk` to identify the user, and `clearUser` to remove the identity, for example on logout:

```js
const sdk = startBrowserSdk({ /* ... */ });

sdk.setUser({
  id: 'u-123',
  email: 'ada@example.com',
  name: 'Ada Lovelace',
  account: 'acme',
  attributes: { plan: 'premium' },
});
sdk.clearUser();
```

Only `id` is required. The identity is added to spans and log records created after the call, so it can be set or changed at any time, such as after the user logs in. Telemetry that was already created is not changed. These attributes are used:

| Field     | Attribute              | Notes |
|-----------|------------------------|-------|
| `id`      | `user.id`              | |
| `email`   | `user.email`           | |
| `name`    | `user.full_name`       | |
| `account` | `elastic.user.account` | The organization or tenant of the user. It is not part of the OpenTelemetry semantic conventions yet. |
| `attributes` | `elastic.user.attributes.<key>` | Custom attributes. Keys must not be empty and values must be strings, finite numbers or booleans. |

Calling `setUser` replaces the whole identity. A call without a non-empty string `id` is ignored and logs a warning. Optional fields that are not non-empty strings, custom attributes with invalid keys or values, and custom attributes beyond the first 20 are ignored, and a warning lists their names. String values other than `id` are truncated to 256 characters. Custom attributes use their own prefix, so they never override `user.*` attributes.

If `startBrowserSdk` is called more than once, later calls return a no-op SDK. `setUser` and `clearUser` on that object have no effect, in the same way as the session API.

User attributes are not added to metrics to avoid high-cardinality attributes. Call `clearUser` explicitly, for example on logout. Refer to [Persistence across page loads](#custom-attributes-persistence) for how long the identity is kept.

:::{important}
`email` and `name` are personal data. EDOT Browser only sends what you pass to `setUser`, so pass only the fields you are allowed to collect.
:::

## Custom attributes [custom-attributes]

Use custom attributes for context that is not tied to a signed-in user, such as a brand, a region or a team, and that also applies to anonymous traffic. Call `setAttributes` on the object returned by `startBrowserSdk` to add them, and `clearAttributes` to remove them:

```js
const sdk = startBrowserSdk({ /* ... */ });

sdk.setAttributes({ brand: 'acme-outlet', region: 'eu-west' });
sdk.clearAttributes();
```

Each key is added with the `elastic.attributes.` prefix, for example `elastic.attributes.brand`. The attributes are added to spans and log records created after the call, in the same way as the identity of `setUser`. Telemetry that was already created is not changed, and metrics never get them to avoid high-cardinality attributes.

The same rules as for the custom attributes of `setUser` apply. Keys must not be empty, values must be non-empty strings, finite numbers or booleans, string values are truncated to 256 characters, and attributes beyond the first 20 are ignored. A warning lists the names of the ignored attributes, never their values. Calling `setAttributes` replaces the whole set, and calling it with an object that is not a plain object is ignored with a warning. `setUser` and `clearUser` never change these attributes, and `setAttributes` and `clearAttributes` never change the identity.

If `startBrowserSdk` is called more than once, later calls return a no-op SDK. `setAttributes` and `clearAttributes` on that object have no effect.

### Persistence across page loads [custom-attributes-persistence]

While a session is active, the identity set with `setUser` and the attributes set with `setAttributes` survive full page loads and reloads, so every event of the session carries the same `user.*`, `elastic.user.*` and `elastic.attributes.*` attributes until you clear them. You don't need to call the APIs again after a page load. EDOT Browser stores them in `localStorage`, under the `elastic_otel_browser.context` key, together with the id of the session they belong to.

- `clearUser` and `clearAttributes` remove what they cleared from storage as well.
- When the session ends, because it expired or because you called `endSession()`, what is stored is removed and is not restored in the next session. Ending a session does not clear what is set on the current page: it stays in memory and is stored again for the next session. Call `clearUser` and `clearAttributes` when the user logs out.
- Only the identity and the custom attributes are stored, and only as they are added to telemetry, including `email` and `name` when you pass them. Don't set values you can't keep in the browser storage of your users.
- When `localStorage` is not available, they are kept in memory only, so they are lost on a page load. Sessions need `localStorage` too, so without it there is no session to tie them to.
- Other tabs of the same session pick up the stored attributes when their page loads. A tab that is already open keeps its own until the next page load.

## Custom actions [custom-actions]

Product analytics needs events that only your application knows about, such as a search, an add-to-cart, or a checkout step. Call `addAction` on the object returned by `startBrowserSdk` to record them. Each call is exported as a log record whose `event.name` is the action name with an `action.` prefix (for example `action.product.search`), so it never clashes with the events EDOT Browser emits:

```js
const sdk = startBrowserSdk({ /* ... */ });

// A search, and the result the user picked
sdk.addAction('product.search', {
  'search.query': query,
  'search.result_count': results.length,
});
sdk.addAction('product.search.result_click', {
  'search.query': query,
  'search.result_position': 3,
  'product.id': 'p-42',
});
```

The log record has the attributes you pass, plus the usual session, user, and page route attributes (`session.id`, `user.*`, `url.template`) and the current page URL as `url.full`. Name actions and attributes in the OpenTelemetry style, lowercase and dot-separated, so they are easy to query.

Limits protect the page and the export payload. Anything outside them is ignored, and a warning lists the attribute names but never their values:

- The action name must be a string of 1 to 128 characters without control characters (such as newlines). Otherwise the call is ignored.
- Values must be strings, finite numbers, or booleans, or arrays of one of those types. String values are truncated to 1024 characters and arrays to their first 20 items. Nested objects are not supported.
- Only the first 20 attributes are kept.
- Attribute names starting with `session.`, `user.`, `url.`, `elastic.`, or `event.` (in any letter case) are reserved and ignored.

Actions are only exported for sampled sessions, like other telemetry. Don't pass personal data, such as the text a user typed in a form, unless you're allowed to collect it.

## Click names [click-names]

A click is identified by a CSS selector, which is hard to read and changes whenever the markup changes. EDOT Browser also gives each `browser.user_action.click` log record a name that a person can read, so product analytics such as funnels and journeys can show "checkout-start" instead of `#root > div:nth-child(3) > button`.

| Attribute | Description |
| --- | --- |
| `browser.user_action.name` | Readable name of the clicked element. |
| `browser.user_action.name_source` | Where the name comes from: `attribute`, `label`, `text`, or `selector`. |

The source tells a name that a developer chose (`attribute`) from one that EDOT Browser derived (`label`, `text`, or `selector`), so a backend can treat derived names with more care.

### How a name is chosen [click-names-precedence]

The first of these that gives a value is used:

1. `data-otel-action` on the clicked element, or on the closest button, link, or element with a `button`, `link`, `menuitem`, or `tab` role (source `attribute`). The value is trimmed and cut to 128 characters.
2. `aria-label` of that interactive element (source `label`).
3. The visible text of that interactive element (source `text`). For an `<input type="button">` or `<input type="submit">` it is the `value`.
4. `title` of that interactive element (source `label`).
5. The CSS selector, the same value as `browser.css_selector` (source `selector`).

Labels from 2 to 4 have whitespace collapsed and are cut to 64 characters, with an ellipsis at the end when cut.

```html
<button data-otel-action="checkout-start">
  <span class="icon" aria-hidden="true">💳</span> Pay now
</button>
```

A click on this button, or on its icon, is exported with `browser.user_action.name` set to `checkout-start` and `browser.user_action.name_source` set to `attribute`. The upstream instrumentation also exports every `data-otel-*` attribute of the clicked element as `browser.element.attributes.<name>`, so any OpenTelemetry backend can read `data-otel-action` from there.

### Privacy [click-names-privacy]

Visible text can contain personal data, so labels from 2 to 4 are only taken from interactive elements, never from other elements such as paragraphs or headings. A label is never taken from:

- A form field (`input`, `textarea`, `select`, or an editable element), or from an element that contains one.
- An element that session replay masks or blocks, or from an element that contains one. That is an element, or a parent of it, matching `[data-elastic-replay="mask"]`, `[data-elastic-replay="block"]`, `replay.privacy.maskTextSelector`, `replay.privacy.blockSelector`, or `replay.privacy.blockClass`. These selectors count whether session replay is turned on or not.

In those cases the name is the CSS selector. A `data-otel-action` value is still used, because the developer wrote it on purpose. To use `data-otel-action` only, set [`clickLabels`](configuration.md#otel_browser_clicklabels-details) to `attribute-only`.

### Known limitations of click names [click-names-limitations]

- Derived labels follow the text of the page, so they change with the language and can be the same for different elements. Use `data-otel-action` for names that must be stable.
- A click whose target is an SVG element, such as an inline icon, is not exported as a click record by the upstream instrumentation, so it has no name. Wrap the icon in an HTML element, or set `pointer-events: none` on the SVG so that the click lands on the button.
- Names are added to `browser.user_action.click` log records only. Frustration signals keep reporting the CSS selector.
- Names are a feature of the click log records, so turning off the `user-action` instrumentation with [`disableInstrumentations`](configuration.md#otel_browser_disableinstrumentations-details) also turns them off.

## Session replay [session-replay]

:::{note}
Session replay is **experimental**. Refer to [`replay` configuration](configuration.md#otel_browser_replay-details) for setup (replay bundle, privacy options, and session sampling).
:::

Replay data is exported on a dedicated logs pipeline with the same OTLP endpoint as other browser logs. Records include `session.id` and `browser.tab.id` when session tracking is active. Large full snapshots can produce very large log bodies in this release (chunking is not implemented yet).

## Frustration signals [frustration-signals]

EDOT Browser detects clicks that show a user is struggling with the page and reports them as log records. Use them to find the sessions worth replaying and the elements that frustrate users the most.

| Event | When |
|---|---|
| `elastic.frustration.rage_click` | The user clicked the same element 3 or more times within 1 second. Reported once per burst. |
| `elastic.frustration.dead_click` | The user clicked an element that looks clickable and the page did not react within 1 second. |
| `elastic.frustration.error_click` | An uncaught error or unhandled promise rejection happened within 1 second of a click, or within 1 second of the response to a request the click started, up to 10 seconds after the click. |

A burst of clicks can produce more than one of these events, for example a rage click on a button that also does nothing. Each log record has these attributes, plus the usual session, user, and page route attributes:

- `browser.css_selector`: the clicked element, in the same format as `browser.user_action.click` records. Clicks inside a button or link, such as on its icon, are reported on the button or link.
- `browser.tag_name`: the tag of the clicked element, such as `BUTTON`.
- `browser.page.x`, `browser.page.y`: where the first click happened.
- `url.full`: the page URL when the user clicked.
- `elastic.frustration.click_count`: on rage clicks, the number of clicks in the burst.
- `exception.type`, `exception.message`: on error clicks, the first error after the click.

The timestamp of the log record is the time of the first click, so it points to the start of the problem in a session replay.

Detection follows these rules to avoid false positives:

- A click is not dead if the page reacts: the DOM changes, a `fetch` or `XMLHttpRequest` request starts, the page scrolls, the URL changes, or the page loses focus or is hidden. The reaction can come from anything on the page, not only from the click.
- Only elements that look clickable can produce dead clicks: links, buttons, elements with a button-like ARIA role or an `onclick` attribute, and elements with a pointer cursor.
- Clicks on form fields, labels, editable content, `canvas`, `video`, and `audio` are ignored, since their reaction doesn't change the DOM and repeated clicks on them are normal.
- Clicks that select text (double and triple clicks) are not rage or dead clicks. Clicks with a modifier key and on links that open in another tab or download a file are not dead clicks.
- Clicks dispatched by scripts are ignored.

Use `frustration.ignoreSelectors` to ignore elements that react to repeated clicks by design, such as quantity steppers. Refer to [`frustration` details](configuration.md#otel_browser_frustration-details).

### Known limitations of frustration signals [frustration-signals-limitations]

- Any DOM change counts as a reaction, so pages that change constantly, such as with an animated carousel or a live ticker, report fewer dead clicks.
- Requests are only detected through the `fetch` and `xhr` instrumentations. With those disabled, a click whose only reaction is a request that takes more than 1 second, without any DOM change, is reported as dead, and errors when the request responds are not error clicks.
- Any request that starts within 1 second of a click is treated as started by it, so an error when an unrelated request responds can be reported as an error click.
- Clicks on elements that react without changing the DOM, such as a button that only plays a sound or copies to the clipboard, are reported as dead. Add them to `frustration.ignoreSelectors`.
- Clicks inside web components (custom elements or shadow DOM) don't produce dead clicks, since changes inside them can't be observed. Clicks inside iframes are not detected.
- When the page is hidden or closed during a burst, rage and error clicks are reported right away, and dead clicks are not reported.
- Frustration signals are not part of the OpenTelemetry semantic conventions yet, so their names use the `elastic.` prefix. They might change once the Browser SIG defines them.

## Next steps [next-steps]

- Refer to [Set up EDOT Browser](setup.md), [Install the agent](install-agent.md), and [Proxy and CORS](proxy-cors.md) for installation and export configuration.
- Refer to [What to expect in {{kib}}](setup.md#what-to-expect-in-kibana) for how traces appear in the Observability app.
- Refer to [Supported technologies](supported-technologies.md) for included instrumentations and [Configure EDOT Browser](configuration.md) for instrumentations, session sampling, page routes, and related options.
