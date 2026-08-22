# Build plan

Nine phases. Each is independently reviewable and leaves the app running. Do them in order —
later phases assume the earlier structure. Commit at the end of each.

Notation: **AC** = acceptance criteria. A phase is not done until every AC passes.

---

## Phase 0 — Repo standing up

Copy `scaffold/` out as the project root, `npm install`, `npm run dev`.

- `themes.css` is already complete; do not regenerate it from the README.
- Confirm Silkscreen and IBM Plex Mono load and that Silkscreen renders at exactly
  10/11/12/25px — it is a bitmap-style face and fractional sizes destroy it.

**AC** — dev server runs, fonts load, the four theme swatches in the placeholder shell
switch the `data-theme` attribute and visibly retint the page.

---

## Phase 1 — Shell and chrome primitives

Build the three-column grid, the theme strip, and the four shared primitives from
`README.md` § "Shared component patterns": `Panel`, `TabStrip`, `Field`, `Meter`.

- Grid: `328px minmax(520px,1fr) 372px`, hard min width 1220px, horizontal scroll below.
- Each column is `min-height:100vh` so its tint runs full height.
- `Panel` takes a `column` prop (`'left' | 'center' | 'right'`) that selects which token
  prefix its title bar and borders use.
- `Meter` renders `▮`/`▯` glyphs — not divs.

Static content is fine. No data yet.

**AC** — all three columns render at the right widths with correct tints and dotted rules;
a `Panel` with a `TabStrip` is visually indistinguishable from the prototype; all four
themes correct.

---

## Phase 2 — Compose panel, local only

The full center column against local state. No network.

Metadata grid, description, tag chips (Enter to add, Backspace on empty to remove last,
click `X` to remove, dedupe, strip leading `#`), the CODE / NOTES / RECORD JSON tabs, the
save bar, and `CLEAR CANVAS`.

- Wire CodeMirror 6 for the CODE surface with the README's syntax token colors:
  comment `#94a586`, string `--accent2`, number `#8a5da8`, keyword `#2f6b8f` weight 500,
  plain `#3a3a32`. Caret `--accent2`. Background `--ccode`. No line numbers, no gutter,
  no active-line highlight — the prototype has none.
- NOTES is a plain textarea. RECORD JSON is read-only and reflects current draft state live.
- The visibility control renders **disabled** pending the privacy decision (see `CLAUDE.md`).
- `SAVE TO PDS` is present but inert; the status line reads the idle string.

**AC** — every field edits and persists in the store; tab switching preserves all field
values; the byte/line counter tracks the active surface; RECORD JSON updates as you type
elsewhere; CodeMirror's theme matches the prototype side by side.

---

## Phase 3 — Draft persistence

Persist the draft to `localStorage` on a debounce and restore it on load, so a refresh
never loses work. This is what makes the idle status line
(`unsaved draft · held in local storage`) true.

**AC** — type, refresh, everything is still there including tags and the active tab.

---

## Phase 4 — Identity and sign-in

`src/atproto/session.ts`.

- OAuth via `@atproto/oauth-client-browser` is the primary path. Register the client
  metadata, handle the callback route, restore sessions on boot.
- App password is the fallback for self-hosted PDSs: resolve handle →
  `com.atproto.identity.resolveHandle` → DID → DID doc → PDS endpoint →
  `com.atproto.server.createSession`.
- Populate the session panel: handle, DID (truncated), PDS host. Fetch the profile avatar
  if one exists; otherwise keep the 6×6 CSS-grid pixel placeholder.
- Real error states: unknown handle, wrong app password, unreachable PDS, expired session.
  Render them in the panel body in `--accent`, not as alerts.

**AC** — sign in and out against a real PDS; refresh keeps the session; each error case
shows a distinct legible message; the sign-in form is keyboard-submittable.

---

## Phase 5 — Lexicon and writes

- Publish `scaffold/lexicons/app.pixlalima.snippet.json`; generate types with
  `@atproto/lex-cli` into `src/lexicons/types/`.
- Resolve the **privacy decision** now and implement the chosen option. Enable the
  visibility control if the decision keeps it.
- `putRecord` with an idempotent TID rkey — `createRecord` only for a genuinely new
  snippet. Read `commit.rev` back into `lastRev`.
- Wire the save-bar state machine for real: `idle → writing → done → idle`, with the
  README's three status strings and the real PDS host and rev substituted.
- Handle 401 (re-auth), 429 (honour `ratelimit-reset`, then exponential backoff), and 413
  (record too large — validate size client-side before the call).

**AC** — a saved snippet is fetchable with `getRecord` and validates against the lexicon;
a forced 429 backs off instead of dropping the record; saving twice with the same rkey does
not create a duplicate; every failure surfaces a specific message and leaves the draft intact.

---

## Phase 6 — Library tree

- `listRecords` on `app.pixlalima.snippet` for the session DID, paginated by cursor until
  exhausted.
- Group in memory: LANGUAGE mode puts each snippet under exactly one group; TAG mode puts it
  under every one of its tags. Groups sorted alphabetically. Open state keyed by group
  **name** so it survives a mode switch.
- Clicking a row loads that snippet into the canvas (title, language, tags, visibility,
  and — unlike the prototype — the real body) and switches to CODE.
- Saving prepends the snippet and force-opens its language group.
- Cache the list in IndexedDB keyed by DID + rev so a cold start paints before the network
  resolves; revalidate in the background.
- Empty state, loading state, and fetch-failure state in the panel body.
- Wire `deleteRecord` behind a confirm on the row.
- Populate the `REPO SIZE` and `LAST COMMIT` rows from real repo data
  (`com.atproto.repo.describeRepo` / the latest commit rev).

**AC** — the tree matches the account's real records; both grouping modes correct; open
state survives mode switches; a cold load paints from cache in under 100ms; delete removes
the record from the PDS and the tree.

---

## Phase 7 — Firehose

`src/atproto/firehose.ts`.

- Jetstream WebSocket, `wantedCollections=app.pixlalima.snippet`. Reconnect with
  exponential backoff. Persist the cursor so a reconnect replays the gap.
- Resolve DIDs to handles through a cached batch lookup — never one request per event.
- Drop events whose record fails lexicon validation. Never render unvalidated remote data.
- Prepend to a list capped at 40. Mark only the newest arrival `fresh` and flash it once
  with `pxflash` — the flash must not re-trigger on unrelated re-renders.
- Feed tabs filter client-side: `ALL PDS`, `FOLLOWING`, and `<LANG>` (first 6 chars of the
  editor's language, uppercased) on exact language match.
- Clicking a row forks it into the canvas: title, language, `filename = forked.<ext>`,
  `description = Forked from <handle>`, and — unlike the prototype — the real body via
  `getRecord`. Switch to CODE.
- Relay panel: throughput meter from the real event rate, cursor-lag meter from the cursor
  delta. On disconnect the live indicator stops blinking and both meters zero out.

**AC** — real events from a real jetstream appear within a second; kill the socket and it
reconnects without duplicating or dropping events; only the newest row flashes; the language
tab relabels when the editor language changes; forking loads the actual code.

---

## Phase 8 — Accessibility, keyboard, and hardening

- Every interactive element is a real control with a visible focus ring that reads on all
  four themes. Tree groups are `<button aria-expanded>`; tab strips are
  `role="tablist"` / `role="tab"`.
- Verify contrast on the small Silkscreen labels in every theme; darken a token if a label
  fails 4.5:1 and record the change in the README's token table.
- Respect `prefers-reduced-motion`: no blink, no flash — substitute a static indicator and
  a one-frame background change.
- Persist the selected theme.
- Error boundary around each column so one pane's failure doesn't blank the app.

**AC** — the whole app is operable from the keyboard alone; contrast passes in all four
themes; reduced-motion is honoured; a thrown error in the feed leaves the left and center
columns working.

---

## Explicitly out of scope for v1

Search, snippet versioning UI, multi-account switching, mobile/responsive layout, sharing
links, embeds, and any server component beyond an optional read-only relay. Ask before
starting any of these.
