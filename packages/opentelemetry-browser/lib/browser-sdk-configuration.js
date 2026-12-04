/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @typedef {{
 *  "document-load": import('@opentelemetry/browser-instrumentation/experimental/document-load').DocumentLoadInstrumentationConfig;
 *  "long-animation-frame": import('@opentelemetry/browser-instrumentation/experimental/long-animation-frame').LongAnimationFrameInstrumentationConfig;
 *  "navigation": import('@opentelemetry/browser-instrumentation/experimental/navigation').NavigationInstrumentationConfig;
 *  "navigation-timing": import('@opentelemetry/browser-instrumentation/experimental/navigation-timing').NavigationTimingInstrumentationConfig;
 *  "resource-timing": import('@opentelemetry/browser-instrumentation/experimental/resource-timing').ResourceTimingInstrumentationConfig;
 *  "fetch": import('@opentelemetry/browser-instrumentation/experimental/fetch').FetchInstrumentationConfig;
 *  "user-action": import('@opentelemetry/browser-instrumentation/experimental/user-action').UserActionInstrumentationConfig;
 *  "xhr": import('@opentelemetry/browser-instrumentation/experimental/xhr').XhrInstrumentationConfig;
 *  "errors": import('@opentelemetry/browser-instrumentation/experimental/errors').ErrorsInstrumentationConfig;
 *  "web-vitals": import('@opentelemetry/browser-instrumentation/experimental/web-vitals').WebVitalsInstrumentationConfig;
 * }} InstrumentationsConfigMap
 */

/**
 * Configuration that is defined in upstream SDK
 * @typedef {Object} SdkConfig
 * @property {boolean} [disabled]
 * @property {Lowercase<keyof typeof import('@opentelemetry/api').DiagLogLevel>} [logLevel]
 * @property {string} [serviceName]
 * @property {string} [serviceVersion]
 * @property {import('@opentelemetry/api').Attributes} [resourceAttributes]
 * @property {{url?: string; tracesUrl?: string; logsUrl?: string; headers?: Record<string, string>}} [exportConfig]
 */

/**
 * Configuration properties that are only in EDOT
 * @typedef {Object} EdotConfig
 * @property {Partial<InstrumentationsConfigMap>} [instrumentations]
 * @property {import('./session.js').SessionConfig} [session]
 * @property {import('./page-route.js').PageRouteResolver | false} [pageRoute] // defaults to `inferPageRoute`
 * @property {boolean | import('./frustration.js').FrustrationConfig} [frustration] // rage, dead and error clicks, defaults to `true`
 * @property {Array<string | RegExp>} [ignoreFetchUrls]
 * @property {Array<keyof InstrumentationsConfigMap>} [disableInstrumentations]
 * @property {import('./replay/types.js').ReplayConfig} [replay]
 */

/**
 * @typedef {SdkConfig & EdotConfig} BrowserSdkConfiguration
 */

/**
 * @typedef {Object} BrowserSdk
 * @property {() => Promise<void>} shutdown
 * @property {import('./session.js').SessionApi['getSession']} getSession
 * @property {import('./session.js').SessionApi['observe']} observe
 * @property {import('./session.js').SessionApi['endSession']} endSession
 * @property {import('./action.js').ActionApi['addAction']} addAction
 * @property {(route: string | undefined) => void} setPageRoute Sets the
 *  low-cardinality route of the current page (e.g. `/product/{id}`), added as
 *  `url.template` to spans and log records. The route applies until the page
 *  path changes, so call it after your router updates the URL. Passing
 *  `undefined` falls back to the `pageRoute` configuration.
 */

export {};
