# Implementation plan: Session replay capture (#141)

**Issue:** [elastic/elastic-otel-rum-js#141](https://github.com/elastic/elastic-otel-rum-js/issues/141)  
**Wire format / config contract:** [design/session-replay.md](design/session-replay.md) (issue [#140](https://github.com/elastic/elastic-otel-rum-js/issues/140))  
**Packaging (`/replay`, CDN):** [#154](https://github.com/elastic/elastic-otel-rum-js/issues/154) — largely parallel; this plan includes a **replay IIFE for smoke/CI**, not full npm `exports` unless bundled in the same delivery.

## Goal

Ship the first **opt-in** session replay slice: capture the DOM with **rrweb**, export **one OTLP log record per rrweb event** (no chunking), **off by default**. The default package entry and IIFE **must not** import rrweb.

## Decisions (confirmed)

| Topic | Choice |
| --- | --- |
| `elastic.replay.start` | **Yes** in slice 1 (one per segment; `elastic.replay.trigger` e.g. `sampled` until sampling ships) |
| Core entry + `replay.enabled: true` | **Normalize to disabled** after diag warning (no recording) |
| `sampleRate` / `errorSampleRate` | **Normalize** (clamp, warn) but **do not apply** until the sampling issue lands |
| Privacy / quality | **Privacy only** in slice 1 (`maskAllInputs`, `maskTextSelector`, `blockSelector`, `blockClass`, `ignoreClass`, `maskInputOptions`) |
| Smoke tests | **Dedicated replay IIFE** build wired into smoke fixtures |
| Experimental | Mark replay **experimental** in docs; call out full-snapshot OTLP size risk (no chunking yet) |

## Out of scope (explicit)

- Per-session replay sampling and `errorSampleRate` buffering ([#141 notes](https://github.com/elastic/elastic-otel-rum-js/issues/141))
- Session rotation → new replay segments on idle/max duration
- Payload **chunking**, packing, `maxChunkBytes`, dedicated replay flush tuning (elastic/rum-dev#3, observability-dev#6140)
- Full **#154** deliverables unless done in the same PR: npm `exports["./replay"]`, `sideEffects`, bundle tree-shake test for apps that skip `/replay`, published replay CDN artifact
- `quality.*` options (slimDOM, canvas, etc.) — use **sensible rrweb defaults** internally; only privacy is configurable

## Architecture

```mermaid
flowchart TB
  subgraph entry [Entry points]
    Core["lib/index.js → sdk.js"]
    ReplayEntry["lib/replay-entry.js (future #154)"]
    ReplayIIFE["build/elastic-otel-browser-replay.js (CI/smoke)"]
  end

  subgraph sdk [SDK core - no rrweb import]
    Start["startBrowserSdk(cfg, deps?)"]
    Norm["normalizeReplayConfig"]
    LogsMain["startLogsSdk - main processors"]
    LogsReplay["startLogsSdk - replay pipeline only"]
    SessLP["SessionLogRecordProcessor"]
    Rec["startReplayCapture (if recorder present)"]
  end

  subgraph rrwebLayer [Replay layer - imports rrweb]
    RrFactory["createRrwebRecorder"]
    Segment["Segment state: id, sequence"]
    Emit["event → Logger.emit"]
  end

  Core --> Start
  ReplayEntry --> Start
  ReplayIIFE --> ReplayEntry
  Start --> Norm
  Start --> LogsMain
  Start --> LogsReplay
  LogsReplay --> SessLP
  Norm --> Rec
  Rec --> Segment
  Rec --> RrFactory
  RrFactory --> Emit
  Emit --> LogsReplay
```

### Two log pipelines

Today `sdk.js` runs one `startLogsSdk` with `User` → `PageRoute` → `Session` processors.

Replay needs a **dedicated** pipeline (per #141):

1. **`SessionLogRecordProcessor`** first (session attributes + respects sampled session via the same `logger.enabled()` patch used for the main provider).
2. **`BatchLogRecordProcessor`** + OTLP exporter (same `logsUrl` / headers as main SDK).

Implementation notes:

- Call `startLogsSdk({ ..., processors: [sessionProcessor], setGlobals: false })` for replay (verify `setGlobals` in `@opentelemetry/browser-sdk` — if missing, register replay `LoggerProvider` only via `getLogger` on that provider, never `logs.setGlobalLoggerProvider`).
- Obtain replay logger: `replayLogsSdk.loggerProvider.getLogger('@elastic/opentelemetry-browser/replay', EDOT_VERSION)`.
- Apply the **same** `getLogger` / `enabled()` patch as the main provider so unsampled sessions emit **no** replay records.
- `shutdown()`: `recorder.stop()` → `replayLogsSdk.shutdown()` (flush batch) **before or with** main `logsSdk.shutdown()`.

### Recorder injection (tests, no public API)

Refactor so recording is started from shared logic, not from a public option:

```js
// lib/sdk.js (conceptual)
export function startBrowserSdk(cfg, deps = {}) {
  const recorderFactory = deps.recorderFactory; // undefined on core entry
  // ...
}
```

- **`lib/replay-entry.js`**: `import {createRrwebRecorder} from './replay/rrweb-recorder.js'`; `export {startBrowserSdk} from './sdk.js'`; thin wrapper that calls `startBrowserSdk(cfg, { recorderFactory: createRrwebRecorder })`.
- **Unit tests**: pass a fake `recorderFactory` that invokes `onEvent` with fixture events (no DOM).
- **Users**: no `recorder` / `recorderFactory` on `BrowserSdkConfiguration`.

### Core entry behaviour

| Input | Behaviour |
| --- | --- |
| No `replay` / `enabled: false` | No replay code path; zero rrweb |
| `replay.enabled: true`, **no** `recorderFactory` | `diag.warn(...)`, normalized config **`enabled: false`** |
| `replay` on core with other fields set | Same warn + force disabled (prevents silent “enabled” config) |

## Wire format (slice 1)

Follow [design/session-replay.md](design/session-replay.md) with these slice-1 simplifications:

| Record | When |
| --- | --- |
| `elastic.replay.start` | Once when a **segment** starts (first `record()` on page load) |
| `elastic.replay.event` | Every rrweb event |

**Attributes (events):**

- `elastic.replay.segment.id` (UUID v4, new per page load / recorder start in slice 1)
- `elastic.replay.sequence` (0, 1, 2, … per segment)
- `elastic.replay.event.type` (rrweb `event.type`)
- `body`: `JSON.stringify(event)` string
- `timestamp`: rrweb `event.timestamp` (ms → ns for OTel)
- `observedTimestamp`: emit time
- No chunk / `packed` attributes (no splitting)

**Start record:**

- `elastic.replay.format`: `rrweb/2`
- `elastic.replay.trigger`: `sampled` (placeholder until sampling)
- Same `elastic.replay.segment.id` as the segment

**Constants:** add to `lib/semconv.js` (or `lib/replay/semconv.js`):

- `REPLAY_SCOPE_NAME = '@elastic/opentelemetry-browser/replay'`
- `EVENT_REPLAY_EVENT = 'elastic.replay.event'`
- `EVENT_REPLAY_START = 'elastic.replay.start'`
- `ATTR_REPLAY_SEGMENT_ID`, `ATTR_REPLAY_SEQUENCE`, `ATTR_REPLAY_EVENT_TYPE`, `ATTR_REPLAY_TRIGGER`, `ATTR_REPLAY_FORMAT`

## Configuration

### `replay` on `BrowserSdkConfiguration`

Mirror **session** normalization style (`lib/session/config.js`):

| Field | Slice 1 behaviour |
| --- | --- |
| `enabled` | Default `false`; invalid → default + warn |
| `sampleRate`, `errorSampleRate` | Normalize like `session.sampleRate` (0..1, clamp, 4 dp); **ignored** for start/stop |
| `privacy` | Object; invalid subfields → default + warn |
| `privacy.maskAllInputs` | Default **`true`** |
| `privacy.maskTextSelector`, `blockSelector`, `blockClass`, `ignoreClass`, `maskInputOptions` | Pass through to rrweb when valid |
| Unknown top-level keys | Warn once; ignore (or strip) |

**Privacy → rrweb `record()` options** (map in `lib/replay/privacy.js`):

- `maskAllInputs` → rrweb `maskAllInputs`
- `maskTextSelector` → combine with `[data-elastic-replay="mask"]` per design doc
- `blockSelector` / `blockClass` → block selectors/classes + `[data-elastic-replay="block"]`
- `ignoreClass` → ignore classes + `[data-elastic-replay="ignore"]`
- `maskInputOptions` → rrweb `maskInputOptions`

Do **not** document `quality`, `maxChunkBytes`, `flushIntervalMs`, `packEvents` until those issues ship (types may use `@typedef` with optional fields commented “not implemented” if needed for forward compatibility).

### When recording runs (slice 1)

Recording starts only if **all** of:

1. `recorderFactory` present (replay entry / injected deps)
2. Normalized `replay.enabled === true`
3. Session is sampled (`session.sampleRate`; existing session manager)
4. `typeof window !== 'undefined'` (browser); skip under Node unit tests unless factory injected

**Slice 1 segment model:** one segment per page load (new `segment.id` + sequence `0` when `startReplayCapture` runs). Do **not** reset on session rotation yet (out of scope).

## File layout (proposed)

```
packages/opentelemetry-browser/
  lib/
    sdk.js                    # integrate replay pipelines + lifecycle
    replay/
      config.js               # normalizeReplayConfig, resolveReplayPrivacy
      capture.js              # segment state, emit start + events
      rrweb-recorder.js       # only file that imports 'rrweb'
      privacy.js              # map config → record() options
      types.js                # JSDoc typedefs
    replay-entry.js           # startBrowserSdk with recorderFactory
    bundle-replay.js          # IIFE global for smoke
  test/
    unit/
      replay-config.spec.js
      replay-capture.spec.js  # mock recorderFactory
      replay-core-warn.spec.js
    smoke/
      replay.spec.js
      fixtures/use-replay.html
```

**Dependencies:** add `rrweb` (pin version aligned with `rrweb/2` format; exact version in implementation PR).

## Implementation phases

### Phase 1 — Config and types (no rrweb)

1. Add `replay` to `EdotConfig` in `sdk.js` / generated types.
2. Implement `normalizeReplayConfig` + unit tests (parity with `frustration-config.spec.js` / session patterns).
3. In `startBrowserSdk`, call normalization early; if `enabled` && !`deps.recorderFactory`, warn and set `enabled: false`.
4. Unit test: disabled → recorder never started (spy on factory).

### Phase 2 — OTLP replay pipeline

1. Second `startLogsSdk` instance with `SessionLogRecordProcessor` only (+ batch export).
2. Share session `logger.enabled()` behaviour with main provider.
3. Unit test: emitted records get `session.id`, `browser.tab.id` when session manager present (extend or mirror `session-processors.spec.js` with replay logger).

### Phase 3 — Capture and rrweb adapter

1. `capture.js`: maintain `segmentId`, `sequence`; `emitStart`, `emitEvent`.
2. `rrweb-recorder.js`: `record({ emit, ...privacyOptions })` → `stop`; wire `checkout` only if needed for slice 1 (optional).
3. `startReplayCapture({ logger, config, recorderFactory })` called from `sdk.js` when enabled.
4. Hook `shutdown()` to stop recorder and flush replay logs SDK.
5. Unit tests with mock events: attributes, body JSON, event names, sequence monotonicity.

### Phase 4 — Entry point and IIFE (smoke + forward #154)

1. `lib/replay-entry.js` — no change to public `package.json` `exports` until #154 (unless combined PR).
2. `npm run build:replay-iife` → `build/elastic-otel-browser-replay.js` (+ min) via esbuild on `lib/bundle-replay.js`.
3. `report:bundle-size`: assert **default** IIFE unchanged; report replay IIFE separately.
4. Copy replay IIFE into `test/smoke/assets` in `test:smoke` (or conditional script).

### Phase 5 — Smoke test

1. Fixture `use-replay.html` loads **replay IIFE**, collector, `startBrowserSdk({ replay: { enabled: true }, session: { sampleRate: 1 } })`.
2. Interact with DOM; assert OTLP logs contain `elastic.replay.start`, `elastic.replay.event`, session attributes, scope name in resource/log scope (per collector utils).
3. Negative: default IIFE fixture with `replay: { enabled: true }` → **no** replay records (and optionally no warn in browser if disabled by normalization).

### Phase 6 — Docs

1. Short section in `docs/reference/edot-browser/configuration.md` — experimental `replay`, privacy options, import path note (“use replay bundle / future `/replay` export”).
2. Link to `design/session-replay.md` for full contract.
3. `docs/release-notes` bullet: experimental replay capture.

## Testing checklist (issue “Done when”)

| Requirement | Test |
| --- | --- |
| Config normalization | `replay-config.spec.js` |
| Disabled → recorder never started | `replay-config.spec.js` / `replay-capture.spec.js` |
| `replay` on core entry warns | `replay-core-warn.spec.js` (capture `diag` or inject deps) |
| Records carry expected attributes | `replay-capture.spec.js` |
| Smoke: enabled → replay logs + session attrs | `smoke/replay.spec.js` |
| Smoke: disabled → none | same or `config-disabled` pattern |
| Default bundle size | `report:bundle-size` on PR |

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Large FullSnapshot exceeds OTLP limit | Document experimental; no chunking in slice 1; diag warn if body over threshold (optional stretch) |
| Two logger providers / global provider | `setGlobals: false` on replay SDK; only use dedicated `getLogger` |
| rrweb in default bundle | No static import from `sdk.js`; bundle test in #154; CI size report on default IIFE |
| Session unsampled | Reuse `logger.enabled()` patch; smoke uses `sampleRate: 1` |
| Privacy defaults wrong | Default `maskAllInputs: true`; smoke asserts masked input in snapshot (light check) |

## Sequencing with #154

| #141 (this plan) | #154 |
| --- | --- |
| `replay-entry.js`, `rrweb-recorder.js`, core integration | `package.json` `exports["./replay"]`, types path |
| `build:replay-iife` for smoke | Published `elastic-otel-browser-replay.min.js` |
| — | `sideEffects`, `test/bundle` tree-shake guard |
| Core warn + force-disable | Document npm/CDN matrix |

**Recommendation:** land #141 first with **replay IIFE + replay-entry module**; follow immediately with #154 to expose the same module as a public subpath (minimal diff).

## Open questions (non-blocking; default if unanswered)

1. **Emit on unsampled session:** If `exportsWithoutSession()` is true, should replay record? **Default:** follow same rule as other logs (record when `exportsWithoutSession()`).
2. **Page route processor on replay logs:** Design says no URL on replay records. **Default:** omit `PageRouteLogRecordProcessor` from replay pipeline.
3. **`session.sequence` on replay records:** Main logs get `session.sequence` from `SessionLogRecordProcessor`. **Default:** include for consistency unless ingest asks to omit for replay dataset.
4. **rrweb version:** Pin latest 2.x compatible with `elastic.replay.format: rrweb/2`. Confirm during implementation against Elastic license policy in `NOTICE.md`.

## Estimated effort

| Phase | Size |
| --- | --- |
| 1–2 Config + pipeline | ~1–2 days |
| 3 Capture + rrweb | ~2–3 days |
| 4–5 IIFE + smoke | ~1 day |
| 6 Docs + polish | ~0.5 day |

**Total:** ~5–7 days for one developer familiar with the package, excluding #154 polish and ingest validation.

## PR strategy

1. **PR A:** Phases 1–3 (unit tests green, no smoke yet) — reviewable core.
2. **PR B:** Phases 4–6 (IIFE, smoke, docs) — or single PR if team prefers one review.

Either way, keep default `npm run build` artefact free of rrweb.

## Incremental code checklist

Apply top to bottom; each block should leave `npm run lint:unit` (or the listed gate) green before the next. Check boxes as you land commits.

### 0 — Prep

- [x] Add `rrweb` to `packages/opentelemetry-browser/package.json` `dependencies` (pinned 2.x); run `npm install`; update `NOTICE.md` if the license script requires it.
- [x] Add replay attribute/event constants in `lib/semconv.js` (or `lib/replay/semconv.js` re-exported from `lib/semconv.js`).

### 1 — Config module (no SDK wiring yet)

- [ ] Create `lib/replay/types.js` with JSDoc `ReplayConfig`, `ReplayPrivacyConfig`, `NormalizedReplayConfig`.
- [ ] Create `lib/replay/config.js` with `normalizeReplayConfig(unknown)`:
  - [ ] Default `enabled: false`, `privacy.maskAllInputs: true`.
  - [ ] Normalize `sampleRate` / `errorSampleRate` like session sampler (clamp, 4 dp, warn).
  - [ ] Validate `privacy` object and known subfields; warn on invalid.
- [ ] Create `lib/replay/privacy.js` with `resolveRrwebRecordOptions(privacy)` (data-attribute selectors + config selectors/classes).
- [ ] Create `lib/replay.js` barrel: export config/types only (optional, match `session.js` pattern).
- [ ] Add `test/unit/replay-config.spec.js` covering defaults, invalid types, clamping, privacy parsing.
- [ ] **Gate:** `npm run test:unit -- test/unit/replay-config.spec.js`

### 2 — Emit helpers (pure, no rrweb)

- [ ] Create `lib/replay/emit.js` (or fold into `capture.js`):
  - [ ] `buildReplayStartRecord({ segmentId, timestamp, trigger, format })`.
  - [ ] `buildReplayEventRecord({ segmentId, sequence, event })` → body string, attributes, hrTime.
- [ ] Add `test/unit/replay-emit.spec.js` (or tests inside `replay-capture.spec.js`) for JSON body and attribute keys.
- [ ] **Gate:** unit tests for emit helpers.

### 3 — Capture orchestration (mock recorder)

- [ ] Create `lib/replay/capture.js`:
  - [ ] `createReplayCapture({ logger, config, recorderFactory })` → `{ start, stop }`.
  - [ ] Segment: new UUID per `start()`; increment `elastic.replay.sequence`; emit `elastic.replay.start` then events.
  - [ ] Define internal `Recorder` interface: `start(emitEvent)`, `stop()`.
- [ ] Add `test/unit/replay-capture.spec.js` with fake `recorderFactory` and mock `logger.emit`.
- [ ] **Gate:** `npm run test:unit -- test/unit/replay-capture.spec.js`

### 4 — SDK integration: config + core warning (still no rrweb)

- [ ] Extend `EdotConfig` in `lib/sdk.js` with `replay?: ReplayConfig`.
- [ ] Change `startBrowserSdk(cfg, deps?)` signature; default `deps = {}`.
- [ ] After session/pageRoute resolution, call `normalizeReplayConfig(cfg.replay)`.
- [ ] If normalized `enabled` && !`deps.recorderFactory`: `diag.warn(...)`, force `enabled: false`.
- [ ] If `replay` present but disabled, ensure recorder is never constructed (no-op path).
- [ ] Export updated types: run `npm run gen:types`; fix `types/sdk.d.ts` if needed.
- [ ] Add `test/unit/replay-sdk-warn.spec.js`: import `startBrowserSdk` from `lib/sdk.js`, stub diag, assert warn + no `recorderFactory` call.
- [ ] **Gate:** `npm run test:unit` (existing + new).

### 5 — Dedicated replay logs pipeline in `sdk.js`

- [ ] After main `logsSdk` setup, when `replayConfig.enabled` && `deps.recorderFactory` && `sessionManager` (or exports-without-session rule):
  - [ ] `replayLogsSdk = startLogsSdk({ logLevel, resourceAttributes, exportConfig, setGlobals: false, processors: [new SessionLogRecordProcessor({ manager: sessionManager })] })`.
  - [ ] Patch `replayLogsSdk.loggerProvider.getLogger` with the same `enabled()` session logic as main provider.
  - [ ] `replayLogger = replayLogsSdk.loggerProvider.getLogger(REPLAY_SCOPE_NAME, EDOT_VERSION)`.
- [ ] Store `replayLogsSdk` and capture handle on closure for `shutdown()`.
- [ ] **Gate:** manual or unit test with in-memory processors if added later; at minimum `npm run test:unit`.

### 6 — Wire capture + shutdown

- [ ] In `sdk.js`, if replay enabled: `createReplayCapture({ logger: replayLogger, config: replayConfig, recorderFactory: deps.recorderFactory })` then `start()` after session/instrumentations ready (document call site in code comment).
- [ ] Extend `shutdown()`: `capture.stop()` → `replayLogsSdk.shutdown()` (await alongside traces/main logs).
- [ ] Extend `test/unit/replay-capture.spec.js` or add integration-style test importing sdk with mock factory (minimal DOM skip if `sdkStarted` — prefer testing capture in isolation + thin sdk test).
- [ ] **Gate:** `npm run test:unit`

### 7 — rrweb adapter (isolated import)

- [ ] Create `lib/replay/rrweb-recorder.js` — **only file** that `import`s `rrweb`.
- [ ] Implement factory matching `Recorder` interface: `record({ emit, ...options })`, `stop` on teardown.
- [ ] Map `resolveRrwebRecordOptions` into rrweb `record()` args; default rrweb quality internally.
- [ ] **Gate:** smoke or manual browser check deferred to step 9; unit tests still use mock factory.

### 8 — Replay entry (npm path, optional before #154)

- [ ] Create `lib/replay-entry.js`: import `createRrwebRecorder`, re-export `startBrowserSdk` wrapper calling `startBrowserSdk(cfg, { recorderFactory: createRrwebRecorder })`.
- [ ] If doing partial #154 in same effort: add `package.json` `exports["./replay"]` → `lib/replay-entry.js` + types; skip until #154 if following split PR strategy.

### 9 — IIFE + build scripts

- [ ] Create `lib/bundle-replay.js`: set `globalThis.startBrowserSdk` from `replay-entry.js`.
- [ ] Add `build:replay-iife` and `build:replay-min` scripts in `package.json`; hook into `build` or separate `build:replay` target.
- [ ] Update `scripts/report-bundle-size.js` invocation in `report:bundle-size` to include replay artifacts **and** assert default IIFE size unchanged (baseline comparison).
- [ ] **Gate:** `npm run build` && `npm run report:bundle-size`

### 10 — Smoke tests

- [ ] Update `test:smoke` script to copy replay build artifacts into `test/smoke/assets`.
- [ ] Add `test/smoke/fixtures/use-replay.html` (replay IIFE + collector snippet).
- [ ] Add `test/smoke/replay.spec.js`: enabled → `elastic.replay.start` / `elastic.replay.event` + `session.id`.
- [ ] Add negative case (default IIFE + `replay.enabled: true`) → no replay scope logs.
- [ ] **Gate:** `npm run test:smoke`

### 11 — Documentation

- [ ] `docs/reference/edot-browser/configuration.md` — experimental `replay` section (privacy only).
- [ ] `docs/reference/edot-browser/telemetry.md` — brief pointer to replay data stream (optional).
- [ ] `docs/release-notes/index.md` — experimental replay note.
- [ ] **Gate:** docs build / link check if CI has one.

### 12 — Lint and types (final)

- [ ] `npm run lint` in `packages/opentelemetry-browser`.
- [ ] `npm run gen:types` && `npm run lint:types`.
- [ ] Verify `lib/index.js` still exports only core `startBrowserSdk` (no rrweb re-export).

### Follow-up (#154, not #141)

- [ ] `package.json` `sideEffects` for tree-shaking.
- [ ] `test/bundle/*` — app not importing `/replay` has no rrweb symbols.
- [ ] Publish `elastic-otel-browser-replay.min.js` in release docs / CDN pipeline.