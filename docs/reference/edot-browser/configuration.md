---
navigation_title: Configuration
description: Configure the Elastic Distribution of OpenTelemetry Browser (EDOT Browser).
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

# Configure EDOT Browser

This page explains how to configure EDOT Browser, which settings are supported, and what's required to start exporting browser telemetry.

EDOT Browser follows OpenTelemetry configuration conventions where possible. Like the upstream OpenTelemetry Browser SDK, it uses explicit configuration at initialization rather than environment variables, which are not available in the browser.

:::{important}
In 0.4 and later, several configuration keys changed to align with the upstream OpenTelemetry Browser SDK. For example, `otlpEndpoint` and `exportHeaders` moved to `exportConfig.url` and `exportConfig.headers`, the top-level `sampleRate` option moved to `session.sampleRate`, and instrumentation keys use short names such as `fetch` and `user-action`. If you're upgrading, refer to [EDOT Browser breaking changes](../../release-notes/breaking-changes.md) for the full list of changes and migration steps.
:::

## Configuration model in the browser [configuration-model-in-the-browser]

EDOT Browser runs in your users' browsers. Configuration passed to EDOT Browser is accessible to end users, since browser source code and runtime values are visible. This is why you shouldn't embed secrets such as API keys in browser configuration.

Environment variables exist at build time only: a bundler replaces `process.env.*` with values when bundling, but these values are not available at runtime in the browser. You can provide configuration at build time (bundler-defined constants) or at runtime (options passed to the initialization function).

EDOT Browser does not read `OTEL_*` variables directly. Instead, it accepts configuration values passed explicitly during initialization.

### Common configuration patterns

Typical configuration patterns include:

- Passing configuration from a server-rendered page.
- Loading configuration from a global object populated at runtime.

The best approach depends on your application architecture and build tooling.

## Minimal required configuration [minimal-required-configuration]

At a minimum, EDOT Browser requires:

- A service name to identify the frontend application.
- An export endpoint that points to a reverse proxy.

You can also set a log level, which is recommended during setup.

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  logLevel: 'info',
  exportConfig: {
    url: 'https://telemetry.example.com',
  }
});
```

- `serviceName` identifies the browser application in {{product.observability}}.
- `exportConfig.url` points to a reverse proxy, not directly to {{product.observability}}.
- `logLevel` controls diagnostic output in the browser console.

## Data stream routing [data-stream-routing]

EDOT Browser sets `data_stream.dataset` to `browser` on the resource used for traces, logs, and metrics.

If the dataset is absent, `undefined`, or `null`, the SDK uses `browser`. Set a valid dataset string in `resourceAttributes` to override this default. Other resource attributes do not remove the default.

With the default Elastic OTel-native data stream routing, Elastic ingest uses these streams:

| Signal | Data stream |
|--------|-------------|
| Traces | `traces-browser.otel-<namespace>` |
| Logs | `logs-browser.otel-<namespace>` |
| Metrics | `metrics-browser.otel-<namespace>` |

The namespace is `default` unless another value is configured. Scope or record routing attributes can override resource routing attributes. Other ingest routing settings can also change the destination. For example, a fixed destination in the Elasticsearch exporter overrides dataset routing. Refer to [Data stream routing](docs-content://solutions/observability/apm/opentelemetry/data-stream-routing.md).

To separate production data, set `data_stream.namespace` to `production`. You do not need to set the dataset:

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  exportConfig: { url: 'https://telemetry.example.com' },
  resourceAttributes: {
    'data_stream.namespace': 'production',
  },
});
```

To retain the previous default dataset, set `data_stream.dataset` to `generic` in `resourceAttributes`:

```js
resourceAttributes: {
  'data_stream.dataset': 'generic',
}
```

Supply the dataset without the `.otel` suffix. Elastic ingest adds the suffix when it uses OTel-native data stream routing. Custom datasets can affect dashboards and integrations. Before you use another dataset, refer to [Custom data stream routing](elastic-agent://reference/edot-collector/config/custom-data-streams.md).

## Supported configuration settings [supported-configuration-settings]

Configuration is passed as an object to `startBrowserSdk`. The following options are supported:

| Option                | Type                     | Description |
|-----------------------|--------------------------|-------------|
| `serviceName`         | `string`                 | Logical name of the frontend service. Defaults to `unknown_service:web` if not set. |
| `serviceVersion`      | `string`                 | Version of the application. Optional. |
| `logLevel` | `"none" \| "error" \| "warn" \| "info" \| "debug" \| "verbose" \| "all"` | Diagnostic log level for the SDK internal logger. Defaults to `info`. Values are lowercase; the SDK accepts them case-insensitively. |
| `resourceAttributes`  | `Record<string, any>`    | Optional resource attributes to attach to telemetry. The dataset defaults to `browser`. Refer to [Data stream routing](#data-stream-routing) for defaults and overrides. |
| `disabled`            | `boolean`                | If `true`, the SDK does not start. |
| `instrumentations`    | `Record<string, Object>` | **Not recommended.** Advanced per-instrumentation config passed through to upstream OpenTelemetry Browser instrumentations. EDOT Browser logs a warning when this option is set. Refer to [instrumentations details](#otel_browser_instrumentations-details). |
| `disableInstrumentations` | `string[]`            | Optional list of instrumentation keys to turn off. Values must match the keys in [instrumentations details](#otel_browser_instrumentations-details). Refer to [`disableInstrumentations` details](#otel_browser_disableinstrumentations-details). |
| `session`             | `{ sampleRate?: number; inactivityTimeout?: number; maxDuration?: number }` | Session tracking and session-level sampling. Refer to [session details](#otel_browser_session-details) for more information. |
| `pageRoute`           | `{ resolver?: ((url: URL, inferPageRoute: (url: URL \| string) => string \| undefined) => string \| undefined) \| false }` | Low-cardinality route of the current page, added as `url.template` on spans and log records. Defaults to inferred routes from the URL. Refer to [`pageRoute` details](#otel_browser_pageRoute-details) for more information. |
| `ignoreFetchUrls`     | `(string \| RegExp)[]`   | URLs to exclude from fetch, XMLHttpRequest, and resource timing instrumentation. OTLP export URLs are always ignored. Refer to [`ignoreFetchUrls` details](#otel_browser_ignorefetchurls-details). Optional; defaults to `[]`. |
| `frustration`         | `boolean \| { ignoreSelectors?: string[] }` | Reports rage, dead, and error clicks. Set to `false` to turn it off. Refer to [`frustration` details](#otel_browser_frustration-details). Optional; defaults to `true`. |
| `clickLabels`         | `"auto" \| "attribute-only"` | How clicks are named in `browser.user_action.name`. With `auto`, a name comes from `data-otel-action`, then a label or the text of the clicked button or link, then the CSS selector. With `attribute-only`, only from `data-otel-action`, then the CSS selector. Refer to [`clickLabels` details](#otel_browser_clicklabels-details). Optional; defaults to `auto`. |
| `replay`              | `{ enabled?: boolean; sampleRate?: number; errorSampleRate?: number; privacy?: object }` | **Experimental.** Session replay (rrweb DOM capture). Off by default. Requires the [replay bundle](#otel_browser_replay-bundle). Refer to [`replay` details](#otel_browser_replay-details). |
| `exportConfig`    | `{ url?: string; tracesUrl?: string; logsUrl?: string; headers?: Record<string, string>}` | Configuration for exporters of the different signals. |
| `exportConfig.url`    | `string` | Base URL of the OTLP export endpoint (reverse proxy). Do not include signal paths such as `/v1/traces`. Defaults to `http://localhost:4318`. |
| `exportConfig.tracesUrl`, `exportConfig.logsUrl`    | `string` | Full URL for one signal, used as is without appending `/v1/<signal>`. Overrides `exportConfig.url` for that signal only. Optional. Refer to [Export endpoint configuration](#export-endpoint-configuration). |
| `exportConfig.headers`    | `Record<string, string>` | Headers to send with export requests. Defaults to `{}`. The reverse proxy typically injects `Authorization`; do not put API keys here in browser code. |


## Export endpoint configuration [export-endpoint-configuration]

Configure `exportConfig.url` to point to a server that accepts OTLP traffic. Use the base URL of the server only: do not include signal paths such as `/v1/traces` or `/v1/logs`. The SDK appends these paths when exporting each signal.

If your server routes OTLP traffic on paths other than `/v1/traces` and `/v1/logs`, set `exportConfig.tracesUrl` or `exportConfig.logsUrl`. Each one is a full URL and is used exactly as written. A signal without its own URL still uses `exportConfig.url` plus the default path, and you can omit `exportConfig.url` when both are set.

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  exportConfig: {
    tracesUrl: 'https://telemetry.example.com/otlp/t',
    logsUrl: 'https://telemetry.example.com/otlp/l',
  },
});
```

For security reasons, Elastic recommends configuring a reverse proxy that forwards OTLP traffic to {{product.observability}}. Refer to [Proxy and CORS configuration](proxy-cors.md) for more details.

Use a service name that identifies your frontend application and doesn't contain special characters, so that data is correctly categorized in {{product.observability}}.

For details on reverse proxy and authorization, refer to [OpenTelemetry for Real User Monitoring (RUM)](docs-content://solutions/observability/applications/otel-rum.md).

## Logging and diagnostics [logging-and-diagnostics]

EDOT Browser uses the OpenTelemetry diagnostic logger.

To troubleshoot setup issues, increase the log level when calling `startBrowserSdk`:

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  logLevel: 'debug',
  exportConfig: {
    url: 'https://telemetry.example.com',
  }
});
```

Diagnostic logs are written to the browser console. For more information on using debug logging to troubleshoot issues, refer to [Enable debug logging for EDOT SDKs](docs-content://troubleshoot/ingest/opentelemetry/edot-sdks/enable-debug-logging.md) and [Enable debug logging](docs-content://troubleshoot/ingest/opentelemetry/edot-collector/enable-debug-logging.md) (Collector).

## EDOT configuration details

This section provides additional details about configuration settings that require further explanation or behave differently in EDOT Browser compared to OpenTelemetry JS.

### `instrumentations` details [otel_browser_instrumentations-details]

:::{warning}
Using `instrumentations` is not recommended for most applications. EDOT Browser aims to provide a stable configuration surface, but the upstream OpenTelemetry Browser instrumentations are still in active development and their configuration can change in ways that break your initialization options on upgrade.

If you set `instrumentations`, EDOT Browser prints a warning in the browser console to remind you that this option is unstable and that future EDOT or instrumentation updates may require changes on your side. For advanced use only, review the `@opentelemetry/browser-instrumentation` version bundled with your EDOT Browser release when you upgrade. Stable, EDOT-specific options for common instrumentation settings are planned separately from this passthrough. For background, refer to [elastic-otel-rum-js#152](https://github.com/elastic/elastic-otel-rum-js/issues/152).
:::

An object whose keys are the configuration keys of the available instrumentations in EDOT and whose values are the corresponding configuration objects. The scope name is the instrumentation identifier attached to exported telemetry.

The following keys are supported:

| Instrumentation   | Key                                              | Scope                                            | Configuration |
|-------------------|--------------------------------------------------|--------------------------------------------------|---------------|
| Long Animation Frame | `long-animation-frame`                              | `@opentelemetry/browser-instrumentation/long-animation-frame` | [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#long-animation-frames) |
| Document load     | `document-load`                                    | `@opentelemetry/browser-instrumentation/document-load`       | [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#document-load) |
| Navigation timing | `navigation-timing`                              | `@opentelemetry/browser-instrumentation/navigation-timing` | [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#navigation-timing) |
| Resource timing   | `resource-timing`                              | `@opentelemetry/browser-instrumentation/resource-timing` | [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#resource-timing) |
| Fetch             | `fetch`                                          | `@opentelemetry/browser-instrumentation/fetch`   | [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#fetch) |
| User action       | `user-action`                                    | `@opentelemetry/browser-instrumentation/user-action`| [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#user-action) |
| XMLHttpRequest    | `xhr`                                            | `@opentelemetry/browser-instrumentation/xhr`     | [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#xhr-xmlhttprequest) |
| Errors            | `errors`                                         | `@opentelemetry/browser-instrumentation/errors`   | [Reference](https://github.com/open-telemetry/opentelemetry-browser/tree/main/packages/instrumentation#errors) |
| Web vitals        | `web-vitals`                                     | `@opentelemetry/browser-instrumentation/web-vitals` | [Reference](https://github.com/open-telemetry/opentelemetry-browser/blob/main/packages/instrumentation/README.md#web-vitals) |
| Navigation        | `navigation`                                     | `@opentelemetry/browser-instrumentation/navigation` | [Reference](https://github.com/open-telemetry/opentelemetry-browser/blob/main/packages/instrumentation/README.md#navigation) |

### `disableInstrumentations` details [otel_browser_disableinstrumentations-details]

Pass an array of instrumentation keys (the same strings as the **Key** column in the table above) to turn off specific instrumentations without using the `instrumentations` object. This option is intended for simple cases such as disabling one or two defaults.

- The value must be an array of strings. Other shapes log a warning in the browser console and are ignored.
- If a string is not a known instrumentation key, EDOT Browser logs a warning and skips that entry.
- If you set both `disableInstrumentations` and `instrumentations` for the same key, `disableInstrumentations` takes precedence. For example, `disableInstrumentations: ['resource-timing']` keeps resource timing disabled even when you also pass other configuration under `instrumentations['resource-timing']`.

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  exportConfig: {
    url: 'https://telemetry.example.com',
  },
  disableInstrumentations: ['web-vitals', 'resource-timing'],
});
```

### `session` details [otel_browser_session-details]

EDOT Browser adds `session.id`, `session.previous_id` (after a session rotates), `session.sampling_rate`, and `browser.tab.id` attributes to spans and log records for **sampled** sessions. Refer to [Sessions](telemetry.md#sessions) for details.

| Option              | Type      | Description |
|---------------------|-----------|-------------|
| `sampleRate`        | `number`  | Fraction of sessions to record, in the range 0–1. Defaults to `1` (100%). The decision is made when a session starts and stays fixed until the session rotates. Invalid values log a warning and fall back to the default; out-of-range values are clamped. Values are truncated to four decimal places (minimum step 0.0001). At `0`, traces and logs—including spans and log records from your application code—are not exported for that session and the `session.start` log record is not emitted. |
| `inactivityTimeout` | `number`  | Seconds without user activity after which the session ends. Defaults to `1800` (30 minutes). Must be between `300` (5 minutes) and `maxDuration`. |
| `maxDuration`       | `number`  | Maximum session length in seconds, regardless of activity. Defaults to `14400` (4 hours). Must be between `1800` (30 minutes) and `86400` (24 hours). |
| `activityEvents`    | `string[]` | DOM events that count as user activity. Defaults to `["pointerdown", "keydown", "scroll", "wheel"]`. Must be a non-empty list of event names; unknown names are used as given but log a warning, because event names are case sensitive. Events not triggered by the user (for example `dispatchEvent` calls) are ignored. |

Incorrect values for `inactivityTimeout` and `maxDuration` fall back to the default and out-of-range values are clamped to the closest limit. In both cases EDOT Browser logs a warning.

#### Session sampling [otel_browser_session-sampling]

Session sampling controls whether EDOT Browser **exports** traces and logs for a given user session. That includes automatic instrumentation and telemetry your application emits through the OpenTelemetry Traces and Logs APIs. The sampling rate is configured with `session.sampleRate`, not a top-level `sampleRate` option.

When a session is **sampled in**, EDOT Browser exports its spans and log records until the session ends or rotates. When a session is **sampled out**, EDOT Browser doesn't export spans or log records for that session. Instrumentations might still run in the browser.

When an active session is available, traces and logs use that session's sampling decision. If the session manager cannot return an active session—for example after a session expires and before user activity starts a new one—there is no per-session decision to apply. When `session.sampleRate` is `1` (the default), the trace sampler still **samples spans in** and log records continue to be exported. For any rate below `1`, spans and logs are not exported until a new session starts.

To stop trace and log export while keeping session machinery active, set `session.sampleRate` to `0`. With `sampleRate: 0`, session state still exists client-side but OTLP export for traces and logs is suppressed.

Metrics your application emits through the OpenTelemetry API are not gated by session sampling today. Refer to [Sessions](telemetry.md#sessions) for signal-specific behavior.

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

sdk.getSession(); // { id, previousId, startTimestamp, sampled }, or undefined when no session is active

const offStart = sdk.observe('session:start', (session, previous) => {
  console.log('Session started', session.id, 'after', previous?.id);
});
const offEnd = sdk.observe('session:end', (session) => {
  console.log('Session ended', session.id);
});
```

Use `sdk.observe(eventName, handler)` to react to session lifecycle events. Supported event names are `'session:start'` and `'session:end'`. Each call returns its own unsubscribe function. Handlers run synchronously. You can register one event without the other.

- Handlers for `'session:end'` run when the session expires, when the application ends it with `endSession()`, when another tab replaces the session, and when `localStorage` is cleared. Expiry runs the handler even if the application produces no telemetry.
- Handlers for `'session:start'` run when this tab starts a session or adopts one started by another tab. The `previous` argument is set only when this tab sees the preceding session end. Handlers registered after `startBrowserSdk` returns do not receive the initial session. Use `getSession()` to read it.
- Browsers throttle timers in background tabs, so `'session:end'` handlers can be delayed until the tab is used again.

#### End a session [otel_browser_session-end]

Call `endSession()` to end the current session before it expires, for example when the user logs out, so the next user does not share the same `session.id`:

```js
function logout() {
  sdk.endSession();
  // ...
}
```

The session ends in every tab of the application and handlers registered with `observe('session:end', …)` are called. As after an expiry, telemetry has no `session.id` until the next user interaction or page load starts a new session, which has the ended session as `session.previous_id`. Calling it when no session is active has no effect.

When web storage is unavailable or after `sdk.shutdown()`, `getSession()` returns `undefined`, and `observe()` and `endSession()` have no effect.

### `pageRoute` details [otel_browser_pageRoute-details]

EDOT Browser adds a `url.template` attribute with the route of the current page (for example `/product/{id}`) to spans and log records. Refer to [Page routes](telemetry.md#page-routes) for details.

Pass an object with a `resolver` property (the same nesting pattern as `session`).

| Option     | Type | Description |
|------------|------|-------------|
| `resolver` | `((url: URL, inferPageRoute: (url: URL \| string) => string \| undefined) => string \| undefined) \| false` | Function that returns the route of the current page, or `undefined` to omit the attribute. Defaults to URL inference (ID-like path segments become `{id}`, query string dropped, hash routes kept). Set to `false` to stop inferring routes; only routes from `setPageRoute` are added then. Invalid values log a warning and fall back to the default. A non-object `pageRoute` value logs a warning and uses the defaults. |

By default, EDOT Browser infers the route from the URL. It replaces ID-like path segments (numbers, UUIDs, hashes, and ULIDs) with `{id}`, drops the query string, and keeps the route of hash-based routers (`#/` or `#!/`). Plain in-page anchors (`#section`) are ignored for routing. For example, `/product/123?ref=ad` becomes `/product/{id}` and `/#/cart/42` becomes `/#/cart/{id}`.

Inferred routes keep other path segments as they are, so URLs with slugs (for example `/blog/my-first-post`) still produce one route per page. To control the routes, set `pageRoute.resolver` to a function that receives the URL of the current page and returns its route, or `undefined` to omit the attribute. EDOT Browser calls it once per URL, including after in-page (SPA) navigations. The function also receives `inferPageRoute` as a second argument (the built-in inference logic), so you can fall back to it for URLs you don't handle. The following example doesn't depend on any framework:

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  pageRoute: {
    resolver: (url, inferPageRoute) =>
      url.pathname.startsWith('/blog/') ? '/blog/{slug}' : inferPageRoute(url),
  },
});
```

Set `pageRoute.resolver` to `false` to stop inferring routes. Only routes passed to `setPageRoute` are added then.

Routers already know the route of the current page. Pass it with the `setPageRoute` method of the object returned by `startBrowserSdk`, after the router updates the URL, for example in an after-navigation hook. The route applies until the page path or hash route changes; query-string changes and plain fragment anchors (`#section`) keep a route set with `setPageRoute`. The override takes precedence over `pageRoute.resolver`. Passing `undefined` to `setPageRoute` clears the override and falls back to `pageRoute.resolver`. The following example uses the [`afterEach` hook](https://router.vuejs.org/guide/advanced/navigation-guards.html#Global-After-Hooks) of Vue Router. Other routers have similar hooks:

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

const sdk = startBrowserSdk({ serviceName: 'my-web-app' });

router.afterEach((to) => sdk.setPageRoute(to.matched.at(-1)?.path));
```

Start EDOT Browser before your router, so `setPageRoute` is available for the first navigation. Routes for the page where EDOT Browser starts come from `pageRoute.resolver`, so use a resolver function if the inferred route of that first page isn't good enough. When EDOT Browser doesn't start, for example because it's disabled, configuration is invalid, or `startBrowserSdk` is called again, `setPageRoute` does nothing. After `sdk.shutdown()`, `setPageRoute` has no effect.

### `ignoreFetchUrls` details [otel_browser_ignorefetchurls-details]

`ignoreFetchUrls` lists URLs that EDOT Browser should not instrument. The SDK always ignores OTLP export URLs for traces and logs to prevent self-instrumentation. When you set `instrumentations`, per-instrumentation `ignoreUrls` values are merged with this list for fetch, XMLHttpRequest, and resource timing.

**Matching rules**

- **Strings** must exactly match the full absolute request URL, including scheme, host, path, and query string. A path-only value such as `/api/health` does not match.
- **`RegExp` values** are partial matches against the URL, consistent with upstream fetch and XHR `ignoreUrls`.

**What is suppressed**

- **Fetch and XHR:** ignored requests produce no spans and do not receive a `traceparent` header, so trace context is not propagated to those endpoints and downstream services are not linked from the browser trace.
- **Resource timing:** ignored URLs are filtered from resource timing log records for every resource type (scripts, stylesheets, images, fonts, and others), not only fetch and XHR. For example, ignoring a URL pattern that matches `analytics.js` also omits resource timing telemetry for that script load.

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  exportConfig: {
    url: 'https://telemetry.example.com',
  },
  ignoreFetchUrls: [
    // Exact match on the full URL
    'https://api.example.com/v1/internal/health?key=abc',
    // Partial match (RegExp)
    /https:\/\/analytics\.example\.net\//,
  ],
});
```

### `frustration` details [otel_browser_frustration-details]

EDOT Browser reports [frustration signals](telemetry.md#frustration-signals) by default. Set `frustration` to `false` to turn them off.

Some elements react to repeated clicks by design, such as quantity steppers, carousels, or maps. Add their CSS selectors to `ignoreSelectors` so clicks on them, or inside them, are not reported:

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  frustration: {
    ignoreSelectors: ['.quantity-stepper', '[data-no-frustration]'],
  },
});
```

Invalid selectors are ignored with a warning.

### `clickLabels` details [otel_browser_clicklabels-details]

Each `browser.user_action.click` log record gets a readable name in `browser.user_action.name`, and its origin in `browser.user_action.name_source`. Refer to [Click names](telemetry.md#click-names) for the order of precedence and the privacy rules.

By default (`auto`), a click is named from `data-otel-action`, then from the `aria-label`, text, or `title` of the clicked button or link, then from its CSS selector. Labels are never taken from form fields or from elements that session replay masks or blocks.

Set `clickLabels` to `attribute-only` to name clicks only with `data-otel-action`, and with the CSS selector otherwise, so that no text of the page is read:

```js
import { startBrowserSdk } from '@elastic/opentelemetry-browser';

startBrowserSdk({
  serviceName: 'my-web-app',
  clickLabels: 'attribute-only',
});
```

Other values are ignored with a warning and `auto` is used.

### `replay` details [otel_browser_replay-details]

:::{warning}
Session replay is **experimental**. Payload sizes can be large (full DOM snapshots are not split yet). Behaviour and configuration may change before general availability.
:::

Session replay captures DOM changes with [rrweb](https://github.com/rrweb-io/rrweb) and exports one OTLP log record per rrweb event under the instrumentation scope `@elastic/opentelemetry-browser/replay`. Wire format and attributes are defined in the [session replay design](https://github.com/elastic/elastic-otel-rum-js/blob/main/design/session-replay.md).

The default `elastic-otel-browser` bundle does **not** include rrweb. With `replay.enabled: true` on the default bundle, the SDK logs a warning and does not record.

#### Replay bundle [otel_browser_replay-bundle]

Load the replay build and call `startBrowserSdk` as usual:

```html
<script src="https://unpkg.com/@elastic/opentelemetry-browser/build/elastic-otel-browser-replay.min.js" crossorigin></script>
<script>
  startBrowserSdk({
    serviceName: 'my-web-app',
    replay: { enabled: true },
    session: { sampleRate: 1 },
  });
</script>
```

For bundler-based apps, import the replay entry point (same `startBrowserSdk` API, recorder included):

```js
import {startBrowserSdk} from '@elastic/opentelemetry-browser/replay';
```

The default npm entry (`@elastic/opentelemetry-browser`) does not include rrweb. Use the `/replay` import for bundled apps, or the script-tag snippet above for CDN deployments.

#### When recording runs

Recording starts only when **all** of the following are true:

- The replay bundle (or an injected recorder) is loaded.
- `replay.enabled` is `true` after normalization.
- The tab runs in a browser with session storage (session attributes are attached to replay logs).
- The [session is sampled](#otel_browser_session-sampling) (`session.sampleRate`).

Unsampled sessions do not start the recorder. Replay log export also follows the session sampling decision on the replay logger.

#### Configuration

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `enabled` | `boolean` | `false` | Master switch for replay capture. |
| `sampleRate` | `number` | `0` | Reserved for per-session replay sampling (0–1). Normalized like `session.sampleRate` but **not applied yet**. |
| `errorSampleRate` | `number` | `0` | Reserved for starting replay after errors (0–1). Normalized but **not applied yet**. |
| `privacy` | `object` | See below | Masking and blocking rules passed to rrweb. |

##### Privacy [otel_browser_replay-privacy]

Privacy options map to rrweb `record()` settings. The SDK also honours `data-elastic-replay="mask"` and `data-elastic-replay="block"` on elements (combined with any selectors you set). `data-elastic-replay="ignore"` suppresses **input and change events** on matching elements; it does not omit elements from DOM snapshots or mutations (and does not hide initial values when `maskAllInputs` is `false`). To exclude sensitive subtrees from the recording, use `blockClass` or `blockSelector`.

| Field | Default | Description |
| --- | --- | --- |
| `privacy.maskAllInputs` | `true` | When `true`, masks all input values in snapshots. |
| `privacy.maskTextSelector` | — | CSS selectors (`string[]`) for text nodes to mask (in addition to `[data-elastic-replay="mask"]`). A single string is accepted and normalized to a one-element array. |
| `privacy.blockSelector` | — | CSS selectors (`string[]`) for subtrees to replace with placeholders (plus `[data-elastic-replay="block"]`). A single string is accepted and normalized to a one-element array. |
| `privacy.blockClass` | — | Class name; matching elements and descendants are blocked. |
| `privacy.ignoreClass` | — | Class name; input and change events on matching elements are not recorded (plus `[data-elastic-replay="ignore"]`). Does not block DOM capture—use `blockClass` or `blockSelector` to omit subtrees. |
| `privacy.maskInputOptions` | — | Per input-type masking options from rrweb (for example password fields). |

Example:

```js
startBrowserSdk({
  serviceName: 'my-web-app',
  replay: {
    enabled: true,
    privacy: {
      maskAllInputs: true,
      blockSelector: ['.billing-details'],
    },
  },
  session: { sampleRate: 1 },
});
```

## Next steps [next-steps]

- Refer to [Install the agent](install-agent.md) and [Proxy and CORS](proxy-cors.md) for installation and proxy configuration.
- Refer to [Metrics, traces, and logs](telemetry.md) for what each signal emits and limitations.
- Review [Supported technologies](supported-technologies.md) for browser and instrumentation support.
- Refer to [Troubleshooting](troubleshooting.md) for EDOT Browser–specific issues, or [OpenTelemetry ingest troubleshooting](docs-content://troubleshoot/ingest/opentelemetry/index.md) for general OTLP ingest issues.
