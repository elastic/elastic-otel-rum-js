# PR [#210](https://github.com/elastic/elastic-otel-rum-js/pull/210) — review follow-up

Reviewer: [@shahzad31](https://github.com/shahzad31) (2026-12-02) — 8 inline comments.

---

## Plan

| # | Area | Fix (short) |
|---|------|-------------|
| 1 | `lib/replay/privacy.js` | Validate configured selectors before joining with builtins; warn + drop invalid parts so builtins stay effective. |
| 2 | `lib/replay/privacy.js` | Default `maskInputOptions` to `{ password: true, ...user }` when `maskAllInputs` is false. |
| 3 | `docs/reference/edot-browser/configuration.md` | Clarify `ignoreClass` / `data-elastic-replay="ignore"` = input events only; point to block options for DOM omission. |
| 4 | `packages/opentelemetry-browser/NOTICE.md` | Revert to 6-line header template only (generated notice stays in release script). |
| 5 | `lib/sdk.js` + session processors | Avoid `nextSequence()` on every replay log (option on `SessionLogRecordProcessor` or replay-specific processor). |
| 6 | `lib/replay/capture.js` | Early `logger.enabled?.()` guard in `onRrwebEvent` before start/event build + sequence bump. |
| 7 | `lib/replay/capture.js` | `try/catch` around `recorder.start(onRrwebEvent)` so rrweb failures don't break SDK startup. |
| 8 | `lib/sdk.js` + `lib/index.js` | Public `startBrowserSdk(cfg)` only; internal two-arg helper for replay `deps`. |
| 9 | `lib/replay/config.js` | `diag.warn` when `sampleRate` / `errorSampleRate` are explicitly set (not applied yet). |

---

## Checklist

- [x] **1** Selector validation in `privacy.js` (mirror `lib/frustration/dom.js` `isValidSelector`)
- [ ] **2** Password default in `maskInputOptions`
- [ ] **3** Docs: `ignoreClass` / ignore attribute wording
- [ ] **4** Revert `NOTICE.md` to template
- [ ] **5** Replay logs without per-event `nextSequence()`
- [ ] **6** Early enabled check in `onRrwebEvent`
- [ ] **7** `try/catch` on `recorder.start`
- [ ] **8** Single-arg public `startBrowserSdk` API
- [ ] **9** Warn on unused `sampleRate` / `errorSampleRate`
- [ ] Tests updated / added where needed
- [ ] `npm test` (or targeted unit tests) green

---

## PR comment replies

Post on the matching [discussion threads](https://github.com/elastic/elastic-otel-rum-js/pull/210) after each item is done.

### 1 — `privacy.js` — invalid selectors (`#discussion_r4769162119`)

<!-- status: done -->

Validated configured selectors via `querySelector` on a document fragment (same as frustration). Invalid comma-separated parts are dropped with `diag.warn`; builtins are always separate list entries so they stay effective even when user selectors are wrong. (`d6ef4c1`)

---

### 2 — `privacy.js` — `maskInputOptions` / password (`#discussion_r4769162130`)

<!-- status: pending -->

> *(reply after fix)*

When `maskAllInputs` is false and `maskInputOptions` is set, we now merge `{ password: true, ...privacy.maskInputOptions }` so password fields stay masked unless explicitly overridden.

---

### 3 — `configuration.md` — `ignoreClass` semantics (`#discussion_r4769162138`)

<!-- status: pending -->

> *(reply after fix)*

Updated the privacy table: `ignoreClass` / `[data-elastic-replay="ignore"]` only suppress input/change events in rrweb, not DOM snapshots. Documented `blockClass` / `blockSelector` for omitting subtrees from the recording.

---

### 4 — `NOTICE.md` — generated output in git (`#discussion_r4769162148`)

<!-- status: pending -->

> *(reply after fix)*

Reverted `NOTICE.md` to the release header template. rrweb licensing is still covered via `scripts/gen-notice.sh` and `scripts/license.rrweb.mit.txt`.

---

### 5 — `sdk.js` — `SessionLogRecordProcessor` / `nextSequence` (`#discussion_r4769162153`)

<!-- status: pending -->

> *(reply after fix)*

Replay log pipeline no longer increments session `sequence` per rrweb event (e.g. `incrementSessionSequence: false` on the processor or a replay-only processor using `sessionToAttributes()` without `nextSequence()`).

---

### 6 — `capture.js` — work before `logger.enabled` (`#discussion_r4769162159`)

<!-- status: pending -->

> *(reply after fix)*

`onRrwebEvent` returns immediately when `logger.enabled?.()` is false, before `startEmitted`, `buildReplayEventRecord`, or `sequence` updates.

---

### 7 — `capture.js` — `recorder.start` try/catch (`#discussion_r4769162165`)

<!-- status: pending -->

> *(reply after fix)*

`recorder.start(onRrwebEvent)` is wrapped in `try/catch`; failures log via `diag.warn` and don't abort `startBrowserSdk`.

---

### 8 — `sdk.js` — public `startBrowserSdk` signature (`#discussion_r4769162169`)

<!-- status: pending -->

> *(reply after fix)*

Public export is `startBrowserSdk(cfg)` again; replay injection uses an internal helper with `deps` so core `.d.ts` doesn't pull in `@rrweb/types` / `rrweb-snapshot`.

---

### 9 — `config.js` — unused sample rates (`#discussion_r4769162179`)

<!-- status: pending -->

> *(reply after fix)*

`normalizeReplayConfig` warns when `sampleRate` or `errorSampleRate` is explicitly set, since those fields are reserved and not applied yet.

---

## Notes

- Selector validation only runs in browser context when `document` exists; in Node tests, skip validation or mock `document` as elsewhere in the package.
- For **8**, `lib/replay-entry.js` can call the internal helper with `recorderFactory`; keep `StartBrowserSdkDeps` off the public type surface in `types/sdk.d.ts`.