/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Array of brand name and version separated by a space
 *
 * @example [" Not A;Brand 99", "Chromium 99", "Chrome 99"]
 *
 * @note This value is intended to be taken from the [UA client hints API](https://wicg.github.io/ua-client-hints/#interface) (`navigator.userAgentData.brands`).
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_BRANDS = 'browser.brands';

/**
 * Preferred language of the user using the browser
 *
 * @example en
 * @example en-US
 * @example fr
 * @example fr-FR
 *
 * @note This value is intended to be taken from the Navigator API `navigator.language`.
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_LANGUAGE = 'browser.language';

/**
 * A boolean that is true if the browser is running on a mobile device
 *
 * @note This value is intended to be taken from the [UA client hints API](https://wicg.github.io/ua-client-hints/#interface) (`navigator.userAgentData.mobile`). If unavailable, this attribute **SHOULD** be left unset.
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_MOBILE = 'browser.mobile';

/**
 * The platform on which the browser is running
 *
 * @example Windows
 * @example macOS
 * @example Android
 *
 * @note This value is intended to be taken from the [UA client hints API](https://wicg.github.io/ua-client-hints/#interface) (`navigator.userAgentData.platform`). If unavailable, the legacy `navigator.platform` API **SHOULD NOT** be used instead and this attribute **SHOULD** be left unset in order for the values to be consistent.
 * The list of possible values is defined in the [W3C User-Agent Client Hints specification](https://wicg.github.io/ua-client-hints/#sec-ch-ua-platform). Note that some (but not all) of these values can overlap with values in the [`os.type` and `os.name` attributes](./os.md). However, for consistency, the values in the `browser.platform` attribute should capture the exact value that the user agent provides.
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_PLATFORM = 'browser.platform';

/**
 * The width of the browser screen in CSS pixels.
 *
 * @note EDOT-specific attribute, not yet defined in OpenTelemetry semantic conventions.
 */
export const ATTR_BROWSER_SCREEN_WIDTH = 'browser.screen.width';

/**
 * The height of the browser screen in CSS pixels.
 *
 * @note EDOT-specific attribute, not yet defined in OpenTelemetry semantic conventions.
 */
export const ATTR_BROWSER_SCREEN_HEIGHT = 'browser.screen.height';

/**
 * The width of the browser viewport in CSS pixels.
 *
 * @note EDOT-specific attribute, not yet defined in OpenTelemetry semantic conventions.
 */
export const ATTR_BROWSER_VIEWPORT_WIDTH = 'browser.viewport.width';

/**
 * The height of the browser viewport in CSS pixels.
 *
 * @note EDOT-specific attribute, not yet defined in OpenTelemetry semantic conventions.
 */
export const ATTR_BROWSER_VIEWPORT_HEIGHT = 'browser.viewport.height';

/**
 * Value of the [HTTP User-Agent](https://www.rfc-editor.org/rfc/rfc9110.html#field.user-agent) header sent by the client.
 *
 * @example CERN-LineMode/2.15 libwww/2.17b3
 * @example Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1.2 Mobile/15E148 Safari/604.1
 * @example YourApp/1.0.0 grpc-java-okhttp/1.27.2
 */
export const ATTR_USER_AGENT_ORIGINAL = 'user_agent.original';

/**
 * A unique id to identify a session.
 *
 * @example 00112233-4455-6677-8899-aabbccddeeff
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_SESSION_ID = 'session.id';

/**
 * The previous `session.id` for this user, when known.
 *
 * @example 00112233-4455-6677-8899-aabbccddeeff
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_SESSION_PREVIOUS_ID = 'session.previous_id';

/**
 * Indicates that a new session has been started, optionally linking to the prior session.
 *
 * @experimental This event is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const EVENT_SESSION_START = 'session.start';

/**
 * A unique id to identify a browser tab or window. Multiple tabs can share the same `session.id`.
 *
 * @example 00112233-4455-6677-8899-aabbccddeeff
 *
 * @note Not defined in semantic conventions yet. EDOT specific until the Browser SIG settles on a name.
 */
export const ATTR_BROWSER_TAB_ID = 'browser.tab.id';

/**
 * Absolute URL describing a network resource according to [RFC3986](https://www.rfc-editor.org/rfc/rfc3986)
 *
 * @example https://www.foo.bar/search?q=OpenTelemetry#SemConv
 */
export const ATTR_URL_FULL = 'url.full';

/**
 * The low-cardinality template of an [absolute path reference](https://www.rfc-editor.org/rfc/rfc3986#section-4.2).
 *
 * @example /users/{id}
 * @example /users/:id
 * @example /users?id={id}
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_URL_TEMPLATE = 'url.template';

/**
 * Unique identifier of the user.
 *
 * @example a9a7f8b0-1c2d-4e3f-8a9b-0c1d2e3f4a5b
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_USER_ID = 'user.id';

/**
 * User email address.
 *
 * @example a.einstein@example.com
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_USER_EMAIL = 'user.email';

/**
 * User's full name.
 *
 * @example Albert Einstein
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_USER_FULL_NAME = 'user.full_name';

/**
 * Account (organization or tenant) the user belongs to.
 *
 * @example acme-corp
 *
 * @note Not defined in semantic conventions. EDOT specific until semantic conventions add an equivalent.
 */
export const ATTR_ELASTIC_USER_ACCOUNT = 'elastic.user.account';

/**
 * Prefix for custom user attributes provided by the application.
 *
 * @example elastic.user.attributes.plan
 *
 * @note Not defined in semantic conventions. EDOT specific so custom keys cannot clash with `user.*` attributes added to semantic conventions later.
 */
export const ATTR_ELASTIC_USER_ATTRIBUTES_PREFIX = 'elastic.user.attributes.';

/**
 * Prefix for custom attributes provided by the application that are not tied to a user, such as a brand or a region.
 *
 * @example elastic.attributes.brand
 *
 * @note Not defined in semantic conventions. EDOT specific so custom keys cannot clash with attributes added to semantic conventions later.
 */
export const ATTR_ELASTIC_ATTRIBUTES_PREFIX = 'elastic.attributes.';

/**
 * Monotonic counter of the spans and log records of a session, starting at 1.
 * Shared by all tabs of the session and reset when the session rotates.
 *
 * @example 42
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_SESSION_SEQUENCE = 'session.sequence';

/**
 * The user clicked the same element 3 or more times in quick succession.
 *
 * @note Not defined in semantic conventions. EDOT specific so it cannot clash with the names the Browser SIG settles on.
 */
export const EVENT_FRUSTRATION_RAGE_CLICK = 'elastic.frustration.rage_click';

/**
 * The user clicked an element that looks clickable and the page did not react.
 *
 * @note Not defined in semantic conventions. EDOT specific so it cannot clash with the names the Browser SIG settles on.
 */
export const EVENT_FRUSTRATION_DEAD_CLICK = 'elastic.frustration.dead_click';

/**
 * A click was followed by an uncaught error.
 *
 * @note Not defined in semantic conventions. EDOT specific so it cannot clash with the names the Browser SIG settles on.
 */
export const EVENT_FRUSTRATION_ERROR_CLICK = 'elastic.frustration.error_click';

/**
 * Number of clicks in a rage click.
 *
 * @example 5
 *
 * @note Not defined in semantic conventions. EDOT specific so it cannot clash with the names the Browser SIG settles on.
 */
export const ATTR_FRUSTRATION_CLICK_COUNT = 'elastic.frustration.click_count';

/**
 * CSS selector of an element, same format as the `user-action` instrumentation.
 *
 * @example #main > div:nth-child(2) > button.submit
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_CSS_SELECTOR = 'browser.css_selector';

/**
 * @example BUTTON
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_TAG_NAME = 'browser.tag_name';

/**
 * @example 10
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_PAGE_X = 'browser.page.x';

/**
 * @example 10
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_BROWSER_PAGE_Y = 'browser.page.y';

/**
 * Event name of the click log record of the `user-action` instrumentation.
 */
export const EVENT_BROWSER_USER_ACTION_CLICK = 'browser.user_action.click';

/**
 * Readable name of a clicked element. It is the `data-otel-action` value when
 * the element has one, otherwise a short label taken from the element, otherwise
 * the CSS selector.
 *
 * @example checkout
 *
 * @note Not defined in semantic conventions yet. EDOT specific until the Browser SIG settles on a name.
 */
export const ATTR_BROWSER_USER_ACTION_NAME = 'browser.user_action.name';

/**
 * Where `browser.user_action.name` comes from: `attribute` (chosen by the
 * developer with `data-otel-action`), `label` (`aria-label` or `title`),
 * `text` (visible text) or `selector` (the CSS selector, as a last resort).
 *
 * @example attribute
 *
 * @note Not defined in semantic conventions yet. EDOT specific until the Browser SIG settles on a name.
 */
export const ATTR_BROWSER_USER_ACTION_NAME_SOURCE =
    'browser.user_action.name_source';

/**
 * @example TypeError
 */
export const ATTR_EXCEPTION_TYPE = 'exception.type';

/**
 * @example Cannot read properties of undefined (reading 'id')
 */
export const ATTR_EXCEPTION_MESSAGE = 'exception.message';

/**
 * The value of the sampling rate for sessions. Necessary to calculate metrics
 *
 * @example 0.1234
 *
 * @experimental This attribute is experimental and is subject to breaking changes in minor releases of `@opentelemetry/semantic-conventions`.
 */
export const ATTR_SESSION_SAMPLING_RATE = 'session.sampling_rate';

/**
 * Instrumentation scope for session replay log records.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const REPLAY_SCOPE_NAME = '@elastic/opentelemetry-browser/replay';

/**
 * A recorded rrweb event emitted as an OTLP log record body.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const EVENT_REPLAY_EVENT = 'elastic.replay.event';

/**
 * Marks the start of a replay segment for a session.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const EVENT_REPLAY_START = 'elastic.replay.start';

/**
 * UUID v4 identifying one recorder run in one tab for one session segment.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_SEGMENT_ID = 'elastic.replay.segment.id';

/**
 * Position of the rrweb event within its segment, starting at 0.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_SEQUENCE = 'elastic.replay.sequence';

/**
 * rrweb EventType for the payload in the log record body.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_EVENT_TYPE = 'elastic.replay.event.type';

/**
 * Why replay recording started for the segment (`sampled` or `error`).
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_TRIGGER = 'elastic.replay.trigger';

/**
 * Replay payload format and major version (e.g. `rrweb/2`).
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_FORMAT = 'elastic.replay.format';

/**
 * 0-based index of a chunk when an event is split across log records.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_CHUNK_INDEX = 'elastic.replay.chunk.index';

/**
 * Number of chunks for one rrweb event when split.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_CHUNK_COUNT = 'elastic.replay.chunk.count';

/**
 * Whether the log body is @rrweb/packer output instead of plain JSON.
 *
 * @note Not defined in semantic conventions. Elastic extension.
 */
export const ATTR_REPLAY_PACKED = 'elastic.replay.packed';
