# Session replay: wire format and config

Status: draft, for review by the Kibana player (elastic/observability-dev#6295)
and ingest (elastic/observability-dev#6293) owners.
Tracking issue: [#140](https://github.com/elastic/elastic-otel-rum-js/issues/140).

This document defines what EDOT Browser sends for session replay and how
`replay` is configured. Capture (elastic/observability-dev#6141) and the export
pipeline (elastic/observability-dev#6140) implement it; the player and ingest
routing read it.

There is no OTel semantic convention for session replay. Everything below is an
Elastic extension, so all new names live under `elastic.replay.*`. EDOT
prefixes names that semantic conventions do not define with `elastic.`, as
`elastic.user.account` and `elastic.user.attributes.*` already do. We rename once
the Browser SIG defines replay, and this document is the mapping we migrate
from.

## Summary

- Each rrweb event becomes one OTLP log record (or several when it is large)
  with `eventName` `elastic.replay.event`, emitted by the instrumentation scope
  `@elastic/opentelemetry-browser/replay`. The body is the rrweb event JSON.
- Events are ordered within a **segment**: one recorder run in one tab for one
  session, normally one page load. A reload or full navigation starts a new
  segment. Every segment starts at sequence `0` with a rrweb Meta and
  FullSnapshot, so it plays on its own.
- Every tab of a sampled session records, but only while it is on screen: a
  hidden tab stops, and a visible one starts a new segment. The player stitches
  the segments of all tabs into one playback, as we understand Dynatrace and
  Datadog do (see [Tabs and playback](#tabs-and-playback)).
- When a segment starts recording, the SDK emits one `elastic.replay.start` log
  record with the replay records, so it shares their data stream and retention.
  Backends use it to know a session has a replay. There is no `rum.has_replay`
  attribute.
- `replay.sampleRate` and `replay.errorSampleRate` are 0..1 rates applied to
  sessions that `session.sampleRate` already kept, decided once per session.

## Replay records

### Identity

| Field | Value |
| --- | --- |
| Instrumentation scope name | `@elastic/opentelemetry-browser/replay` |
| Instrumentation scope version | EDOT Browser version |
| `eventName` | `elastic.replay.event` |
| `timestamp` | rrweb `event.timestamp` (ms, converted to ns) |
| `observedTimestamp` | time the SDK emitted the record |
| `severityNumber` | unset |
| `body` | string: the rrweb event JSON, or one chunk of it (see [Chunking](#chunking)) |

The scope name follows the package-name convention of the other EDOT and
upstream scopes, so it does not depend on which recorder we use. The POC scope
`elastic-rrweb` named the library rather than the producer.

### Attributes

Set on every replay record:

| Attribute | Type | Description |
| --- | --- | --- |
| `session.id` | string | Added by the session log processor, like on every other EDOT signal. |
| `browser.tab.id` | string | Added by the session log processor. |
| `elastic.replay.segment.id` | string | UUID v4, new for each segment. |
| `elastic.replay.sequence` | int | Position of the rrweb event in its segment. Starts at `0`, increases by 1 per event. All chunks of an event share it. |
| `elastic.replay.event.type` | int | rrweb [`EventType`](https://github.com/rrweb-io/rrweb/blob/master/packages/types/src/index.ts): 0 DomContentLoaded, 1 Load, 2 FullSnapshot, 3 IncrementalSnapshot, 4 Meta, 5 Custom (from `rrweb.record.addCustomEvent`), 6 Plugin (from rrweb record plugins such as console recording, data is `{plugin, payload}`), 7 Asset, 8 Annotation. New rrweb types are passed through as they are. |

Set only when the value differs from the default. A missing attribute means
the default:

| Attribute | Type | Default | Description |
| --- | --- | --- | --- |
| `elastic.replay.chunk.index` | int | `0` | 0-based index of this chunk. |
| `elastic.replay.chunk.count` | int | `1` | Number of chunks for this event. |
| `elastic.replay.packed` | boolean | `false` | `true` when the body is `@rrweb/packer` output instead of plain JSON. |

Most records are small incremental events that are neither split nor packed, so
leaving these out keeps them about 20% smaller in OTLP/JSON. The browser
exporter does not compress requests, so per-record bytes go over the network as
they are. A split event sets both chunk attributes on every chunk, including
`chunk.index: 0` on the first.

`session.previous_id` and `session.sampling_rate` also appear because the
session processor adds them. Records carry no URL attributes: the rrweb Meta
event has the page URL, and the player takes navigations from the OTel data.

The chunk attributes (`elastic.replay.chunk.*`, `elastic.replay.packed`) are
shared with elastic/observability-dev#6140.

### Segments and ordering

A segment is the event stream of one recorder run in one tab for one session.
The SDK starts a new segment, with a new `elastic.replay.segment.id`, a
sequence reset to `0`, and a Meta and FullSnapshot as its first events, when:

- a page loads and recording starts (a full navigation or reload starts a new
  JS context and a new segment),
- the session rotates while the page is open (idle timeout or max duration),
- recording starts again after `stopReplay()`,
- a hidden tab becomes visible again and passes the resume rule (see
  [Tabs and playback](#tabs-and-playback)).

Periodic checkouts and `resumeReplay()` add FullSnapshots inside the current
segment. They do not start a new one.

Why not one sequence per session, as in the POC: a session is shared by all tabs
of an origin (`localStorage`), so tabs write interleaved, colliding counters, and
the counter has to survive page loads through storage. A per-segment counter
lives in memory, never collides, and a gap in it means a record was lost.

How a player reads a session:

1. List the session's segments: the `elastic.replay.start` records for the
   `session.id` (see below), or a terms aggregation on
   `elastic.replay.segment.id` in the replay data.
2. Fetch each segment's records sorted by `elastic.replay.sequence`, then
   `elastic.replay.chunk.index` with missing values first (`missing: "_first"`).
   Page with `search_after` on those two fields.
3. Reassemble chunks, unpack packed events, and play.
4. Order the segments by start time, across all tabs of the session. Each starts
   with a FullSnapshot, so rrweb rebuilds the page at every boundary, whether it
   is a page load in the same tab or a switch to another tab. Never merge the
   events of two segments into one rrweb stream; play them one after the other
   (see [Tabs and playback](#tabs-and-playback)).

If a FullSnapshot is incomplete (a chunk or record is missing), the segment is
not playable until its next FullSnapshot. A player skips ahead to it rather than
replaying incremental events on top of a missing DOM.

### Tabs and playback

A session is shared by all the tabs of an origin, and every tab of a sampled
session records. A player shows one canvas, as we understand Dynatrace and
Datadog do: the tab is not part of the picture, and switching tabs replaces the
document. Playing each tab as a separate replay, or as tabs inside the player,
was prototyped in the player and put on hold. It does not match what the user
saw.

#### Recording follows visibility

Each tab decides for itself. JavaScript gives a page `visibilitychange` and
nothing about other tabs, so there is no coordination between tabs.

- **Hidden** (`visibilitychange` to hidden, or `pagehide`): the recorder stops.
  No replay records are written while the tab is hidden. The session does not
  end.
- **Visible again**: the recorder does not restart at once. It restarts when the
  tab has been visible for a short time, or on the first user interaction,
  whichever comes first. A restart starts a new segment (own start record, Meta
  and FullSnapshot). The delay means a quick pass through a tab costs nothing,
  and the interaction means a tab the user acts on is never missed. Waiting for
  an interaction alone would miss a user who reads a dashboard or watches a
  screen update, and the player would show the previous tab's last frame the
  whole time.
- A tab that loads in the background starts recording the same way, when it
  passes the resume rule.
- No `focus` or `blur`. They also fire for devtools and iframes, and moving
  focus between two windows side by side would restart recording at every
  click. Two windows that are both visible never hide, so both keep recording.

A segment is therefore a stretch during which its tab was on screen. There are no
visibility markers, and the player needs no other signal to tell visible from
hidden.

#### Stitching

The player stitches in the browser. The data of every tab is stored anyway, so a
stitched copy written by the SDK or a backend would only add storage, and it
would take away what the player can still choose, such as showing one tab at a
time or two windows side by side. A player:

1. Reads the segments of all tabs of the session and orders them by start time.
2. When two segments overlap (two windows on screen), lets the later one win. The
   earlier one ends where the later one starts.
3. Plays them back to back. A segment's first events are Meta and FullSnapshot,
   so rrweb replaces the document at each switch. The player needs no multi-tab
   logic.

Between the last event of one segment and the first event of the next, the player
shows the last frame. The user was on another tab or idle. A segment ends at its
last event, not at the moment the tab was hidden.

A segment from the same `browser.tab.id` as the one before it is a page load or a
resume in that tab, and plays the same way. A tab indicator comes for free from
`browser.tab.id` on the segments.

#### Cost of snapshots

Each resume costs one FullSnapshot. The rrweb options that decide its size,
`inlineStylesheet` (on by default) and `inlineImages` (off), are fixed when the
recorder starts. `takeFullSnapshot` takes no overrides, so every snapshot inlines
all stylesheet text. Making later snapshots lighter, for example by leaving out
CSS already sent, would be custom work in the SDK or the player. First we
measure a snapshot with and without inlined CSS. `slimDOM` (see the privacy
follow-up) shrinks every snapshot and helps here.

#### Tab opened, changed and closed

JavaScript has no event for these, so they can only be inferred, and a tab
indicator is all that stitching needs.

- Opened: the first time a `browser.tab.id` appears in the session's data.
- Changed: a segment of another tab starts.
- Closed: a `beforeunload` log (issue #236) followed by no more telemetry with
  that `browser.tab.id`. It is best effort. `beforeunload` often does not fire on
  mobile, with bfcache, in a background tab, or when the browser is killed, and
  the record has to be flushed while the page unloads. A player shows this as
  "tab ended", not "closed". A tab left open at the end of a session looks the
  same.
- `browser.tab.id` comes from `sessionStorage`, which browsers copy when a tab is
  duplicated or opened from another. Two live tabs can then share an id, which
  breaks "opened" and "closed". Stitching does not depend on it, since it uses
  segments and time only.

#### Data from SDKs that do not pause

A segment recorded before this change spans the hidden periods of its tab. A
player can still estimate the tab on screen: pointer, scroll and key events only
come from the visible tab, so the tab with the latest of them owns the screen.
Rebuilding the DOM at the switch means replaying that tab's own events up to
that time. It is a guess and will sometimes pick the wrong tab, so it is a
fallback for old data, not the design.

### Chunking

rrweb FullSnapshots can exceed 1 MB, more than many OTLP endpoints accept per
request. The SDK serializes the event (and packs it when packing is on), then
splits the string into UTF-8-safe pieces of at most `replay.maxChunkBytes` bytes
(default 256 KiB). Each piece is its own log record with the same attributes,
except `elastic.replay.chunk.index`. Events that fit in one record carry no
chunk attributes.

To reassemble: group by `elastic.replay.segment.id` and
`elastic.replay.sequence`, read `chunk.count` (default `1`), check that all
pieces are present, concatenate the bodies in `chunk.index` order (default `0`),
then `JSON.parse` the result (or `unpack` it when `elastic.replay.packed` is
`true`). Drop events with missing chunks.

Producers never emit more than 256 chunks for one event and drop larger events
with a diagnostic. Consumers may reject `chunk.count` above 256.

### Replay start record

When a segment starts recording live, the SDK emits one record through the
replay logger (scope `@elastic/opentelemetry-browser/replay`), so it lands in
the replay data stream next to the events it describes.

Keeping it there ties its lifetime to the replay data. In the regular logs
stream it would follow a different retention: a session could keep showing a
replay after the replay data aged out, or lose its replay marker while the data
still exists.

| Field | Value |
| --- | --- |
| Instrumentation scope | `@elastic/opentelemetry-browser/replay` |
| `eventName` | `elastic.replay.start` |
| `timestamp` | timestamp of the segment's first rrweb event |
| `session.id`, `browser.tab.id` | added by the session log processor |
| `elastic.replay.segment.id` | the segment it starts |
| `elastic.replay.trigger` | `sampled` (recorded from the start) or `error` (started by `errorSampleRate`) |
| `elastic.replay.format` | `rrweb/2`: body format and its major version |

Each segment emits its own start record, so a session that reloads or
navigates has several: one per page load, per tab, and per time a hidden tab resumes. A session has a replay
when at least one `elastic.replay.start` record exists for its `session.id`. The sessions transform can set `has_replay` from that and
the player can list segments from the same records. Both query the replay data
stream filtered on `event_name: elastic.replay.start`, which matches one record
per segment.

A `has_replay` value stored by a transform is a snapshot: it means the session
had a replay when the transform ran. The player checks that the data still
exists when it opens and shows its past-retention state otherwise.

Retention deletes whole backing indices, oldest first. A segment that spans two
backing indices can lose its start record and first FullSnapshot while later
events remain; the player then starts at the segment's next FullSnapshot.

We chose this over a `rum.has_replay` attribute on all signals because:

- the attribute adds bytes to every span and log of the session;
- signals emitted before recording starts (before the recorder loads, or before
  the error that triggers an error-sampled replay) would not carry it, so a
  backend still has to aggregate "any record has it";
- it needs every signal processor to know the recorder state;
- the start record also gives the trigger, the format and the segment list.

The Kibana POC derives `hasReplay` with an aggregation over the replay index.
That keeps working, but a lookup on the start records is far cheaper.

### Examples

A small event in OTLP/JSON (resource and scope omitted):

```json
{
    "timeUnixNano": "1793551234567000000",
    "observedTimeUnixNano": "1793551234570000000",
    "eventName": "elastic.replay.event",
    "body": {"stringValue": "{\"type\":3,\"data\":{\"source\":2,\"type\":2,\"id\":42,\"x\":310,\"y\":88},\"timestamp\":1793551234567}"},
    "attributes": [
        {"key": "session.id", "value": {"stringValue": "6f1c2e7a-0d3b-4c55-9a8e-2b7f9e0c1d34"}},
        {"key": "browser.tab.id", "value": {"stringValue": "b2e4d7c1-5a6f-4e3b-8c9d-0a1b2c3d4e5f"}},
        {"key": "elastic.replay.segment.id", "value": {"stringValue": "9d8c7b6a-5e4f-4a3b-9c2d-1e0f9a8b7c6d"}},
        {"key": "elastic.replay.sequence", "value": {"intValue": "57"}},
        {"key": "elastic.replay.event.type", "value": {"intValue": "3"}}
    ]
}
```

It is neither split nor packed, so it has no chunk or `packed` attributes.

A FullSnapshot of 600 KiB with the default chunk size becomes three records
with `elastic.replay.sequence` `1`, `elastic.replay.event.type` `2`,
`elastic.replay.chunk.count` `3` and `elastic.replay.chunk.index` `0`, `1`, `2`.

The start record for the same segment:

```json
{
    "timeUnixNano": "1793551230001000000",
    "eventName": "elastic.replay.start",
    "attributes": [
        {"key": "session.id", "value": {"stringValue": "6f1c2e7a-0d3b-4c55-9a8e-2b7f9e0c1d34"}},
        {"key": "browser.tab.id", "value": {"stringValue": "b2e4d7c1-5a6f-4e3b-8c9d-0a1b2c3d4e5f"}},
        {"key": "elastic.replay.segment.id", "value": {"stringValue": "9d8c7b6a-5e4f-4a3b-9c2d-1e0f9a8b7c6d"}},
        {"key": "elastic.replay.trigger", "value": {"stringValue": "sampled"}},
        {"key": "elastic.replay.format", "value": {"stringValue": "rrweb/2"}}
    ]
}
```

## Ingest notes

For elastic/observability-dev#6293:

- Route on the scope name `@elastic/opentelemetry-browser/replay` and set
  `data_stream.dataset` to `rum.replay`. This also routes the
  `elastic.replay.start` records, so they get the same retention as the events.
- The Elasticsearch exporter in `otel` mode appends `.otel` to the dataset, so the
  index is `logs-rum.replay.otel-<namespace>`. The POC index pattern
  `logs-rum.replay-*` does not match it; the player should query
  `logs-rum.replay*` or the routing should use a dataset that matches.
- `logs-rum.replay.otel-*` also matches `logs-*.otel-*`. Views that read RUM
  logs with that pattern (Overview, Sessions) must exclude `logs-rum.replay*`,
  or every query also scans the replay data.
- Mappings: `body` stored but not indexed for full text; `session.id`,
  `browser.tab.id` and `elastic.replay.segment.id` as `keyword`;
  `elastic.replay.sequence`, `chunk.index`, `chunk.count` and `event.type` as
  `long`; `elastic.replay.packed` as `boolean`. Map the optional fields
  explicitly so queries and sorts work before the first split or packed event
  arrives.

## Configuration

```js
import {startBrowserSdk} from '@elastic/opentelemetry-browser/replay';

startBrowserSdk({
    session: {sampleRate: 0.5},
    replay: {
        enabled: true,
        sampleRate: 0.1,
        errorSampleRate: 1,
        privacy: {
            maskAllInputs: true,
            maskAllText: false,
            maskTextSelector: '.customer-name',
            blockSelector: '.payment-form',
        },
        quality: {
            recordCanvas: false,
            sampling: {mousemove: 50, scroll: 150},
        },
    },
});
```

Replay is off unless `replay.enabled` is `true` and the SDK was started from a
replay entry point (see [Packaging](#packaging)).

### Packaging

Replay ships in the same npm package, `@elastic/opentelemetry-browser`, as a
second import path (a subpath export), not as a separate package. The core
entry point never imports rrweb. The `/replay` entry point exports the same
`startBrowserSdk` with the recorder (rrweb, segments, chunking) built in. Both take the same config, and core still owns the `replay`
config, the sampling decision and the replay logger. There is no option to pass
a recorder, so users cannot plug in their own. Tracked in #154.

| | Without replay | With replay |
| --- | --- | --- |
| npm import path | `@elastic/opentelemetry-browser` | `@elastic/opentelemetry-browser/replay` |
| CDN file | `elastic-otel-browser.min.js` | `elastic-otel-browser-replay.min.js` |

Both CDN files are built from the package when it is published.

rrweb is a regular dependency of the package, so every install downloads it.
That only affects install size: bundlers include only what the app imports, so
apps that never import `/replay` have no rrweb in their bundle. A `replay`
config passed to the core entry point logs a warning and records nothing.

Loading the recorder on demand, only for sessions picked for replay, is left out
for now. On the CDN the IIFE build cannot code-split, sites would host two
version-matched files and allow the second one in CSP `script-src`, and error
mode would start buffering late. It can be added later behind the same config.

### Top level

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `enabled` | boolean | `false` | Turns replay on. |
| `sampleRate` | number, 0..1 | `0` | Share of sampled sessions recorded from the start. |
| `errorSampleRate` | number, 0..1 | `0` | Share of the remaining sampled sessions recorded from their first error. |
| `privacy` | object | see below | Masking and blocking. |
| `quality` | object | see below | Recorder fidelity and cost. |
| `maxChunkBytes` | number | `262144` | Largest body per record, in bytes. Owned by elastic/observability-dev#6140. |
| `flushIntervalMs` | number | `1000` | Replay batch export interval. Owned by elastic/observability-dev#6140. |

Rates follow `session.sampleRate`: 0..1, invalid values fall back to the default
with a warning, out-of-range values are clamped, four decimal places.

### Sampling

Replay only runs for sessions that `session.sampleRate` kept, so the share of
all sessions recorded from the start is `session.sampleRate * replay.sampleRate`.

`errorSampleRate` exists to get replays of the sessions that hit an error
without recording every session. The SDK keeps a short buffer in memory and only
sends it when an error happens, so the replay shows what led up to it. Sessions
without errors send nothing. Sentry's `replaysOnErrorSampleRate` works the same
way.

The decision is made once per session and is the same in every tab and on every
page load. The POC drew `Math.random()` on each page load, so a session could
record its first page and not its second. Instead, the SDK derives a value `u` in
`[0, 1)` from the last 8 hex digits of `session.id`. These are independent of the
first 8 digits that `SessionSampler` uses, so the two decisions do not correlate.

- `u < sampleRate`: record from the start (`trigger: sampled`).
- otherwise, `(u - sampleRate) / (1 - sampleRate) < errorSampleRate`: buffer in
  memory and record from the first error (`trigger: error`).
- otherwise: do not record.

Error mode keeps a bounded buffer that always begins with a FullSnapshot (the
recorder checks out often while buffering). On the first uncaught error or
unhandled rejection, the buffer becomes the start of a segment and recording
continues live. The session is marked live in session storage so later page
loads, in any tab, record from the start. The buffer size and checkout interval
belong to elastic/observability-dev#6141.

### `privacy`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `maskAllInputs` | boolean | `true` | Replace the value of every input with `*`. |
| `maskAllText` | boolean | `false` | Replace all text content with `*`. |
| `maskInputOptions` | object | | Per input type masking, as in rrweb, when `maskAllInputs` is `false`. |
| `maskTextSelector` | string | | CSS selector whose text is masked. |
| `blockSelector` | string | | CSS selector whose elements are replaced by an empty box of the same size. |
| `ignoreSelector` | string | | CSS selector whose input events are not recorded. |
| `maskInputFn` | function | | Custom input masking. |
| `maskTextFn` | function | | Custom text masking. |

The selectors `[data-elastic-replay="mask"]`, `[data-elastic-replay="block"]`
and `[data-elastic-replay="ignore"]` always apply, so markup can opt out without
config. Configured selectors add to them.

#### Canvas

A `<canvas>` is recorded as image frames or drawing calls (including the
strings passed to `fillText`), not as DOM text, so masking cannot apply to it.
Only blocking can. Privacy settings take precedence over `quality.recordCanvas`:

- With `maskAllText: true`, no canvas is recorded, even when `recordCanvas` is
  `true`. The SDK logs a warning when both are set.
- A canvas that matches `maskTextSelector` or `[data-elastic-replay="mask"]`,
  or sits inside an element that does, is blocked instead of recorded.
- A canvas that matches `blockSelector` or `[data-elastic-replay="block"]` is
  blocked, as any other element.

### `quality`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `slimDOM` | boolean | `true` | Drop scripts, comments and head noise from snapshots. |
| `inlineStylesheet` | boolean | `true` | Inline stylesheets so playback does not depend on the site's CSS URLs. |
| `collectFonts` | boolean | `false` | Record web fonts. |
| `recordCanvas` | boolean | `false` | Record `<canvas>` content. Large, and it cannot be masked, only blocked (see [Canvas](#canvas)), so off by default. |
| `sampling` | object | `{mousemove: 50, scroll: 150, input: 'last', canvas: 2}` | rrweb event sampling; ms intervals, and frames per second for `canvas`. |
| `checkoutIntervalMs` | number | `300000` | Take a new FullSnapshot this often while recording live. |
| `packEvents` | boolean | `false` | Compress each event with `@rrweb/packer` and set `elastic.replay.packed`. |

## Migration from the POC

| POC (#78) | This document |
| --- | --- |
| scope `elastic-rrweb` | scope `@elastic/opentelemetry-browser/replay` |
| `elastic.rum.log.type: replay` | `eventName: elastic.replay.event` |
| `rum.sessionId` | removed, `session.id` only |
| `rr-web.event`, `rr-web.offset` (session-wide, sessionStorage) | `elastic.replay.segment.id` + `elastic.replay.sequence` |
| `rrweb.type` | `elastic.replay.event.type` |
| `rr-web.chunk` (1-based), `rr-web.total-chunks`, on every record | `elastic.replay.chunk.index` (0-based), `elastic.replay.chunk.count`, only on split events |
| `rrweb.packed` (0/1), on every record | `elastic.replay.packed` (boolean), only when `true` |
| `page.url`, `page.url.path` on every record | removed |
| custom body `{type: 99, data: {name: 'replay-started'}}` | `elastic.replay.start` log record |
| `rum.has_replay` on all signals | `elastic.replay.start` log record |
| `samplingRate: 10`, `errorSamplingRate: 100` (percent) | `sampleRate: 0.1`, `errorSampleRate: 1` |
| `quality.maxChunkBytes` | `replay.maxChunkBytes` |
| `recordCanvas` default `true` | default `false` |

## Open questions

- Is `maskAllText: false` the right default, or should replay mask all text until
  the app opts out? This needs a privacy review.
- Packed bodies are binary strings. Over OTLP/JSON they inflate through escaping,
  which can cancel the compression. We may need a base64 body or to rely on
  transport compression instead; to measure in elastic/observability-dev#6140.
- Do we need `elastic.replay.format` on every replay record, so the replay data is
  readable without the start records?
- Resume rule: how long must a tab be visible, and which events count as an
  interaction (clicks and keys, scroll, touch)? Align with session activity.
- Should a pause write a small end marker, so the player knows when the tab was
  hidden and not only its last event? It costs one record and one `pagehide`
  flush.
- One start record per resume may be a lot for users who switch tabs often.
  Continuing the same segment with markers is the alternative. It keeps one start
  record per page load and moves the cutting into the player.
- How big is a FullSnapshot with and without inlined CSS in real apps? That sets
  the resume delay and decides whether lighter later snapshots are worth it.
- `browser.tab.id` can be shared by a duplicated tab. Do we detect it, for
  example by checking for another live tab at start, or accept it?
- `beforeunload` or `pagehide` for the tab-ended signal, and how to flush it
  (issue #236).
