# pixlalíma — agent instructions

You are implementing **pixlalíma**, a code-snippet manager where every snippet is a record
in the user's own ATProto repository (their PDS). There is no app-owned database.

## Read these first, in this order

1. `README.md` — the design specification. Exact colors, type, spacing, layout, and
   interaction behavior. This is the source of truth for anything visual.
2. `BUILD_PLAN.md` — the phased build order with acceptance criteria per phase.
3. `Pixlalima.dc.html` — the visual prototype. Open it in a browser to see the intended
   result. **Do not port its code.** It runs on an unrelated streaming-component runtime;
   it exists to show you what "done" looks like.
4. `screenshots/` — the same layout in all four themes.
5. `scaffold/` — a working starter repo. Copy it out as the project root and build inside it.

## Ground rules

- **The design is final.** Colors, spacing, type, and border treatments in `README.md` are
  exact. Do not substitute a component library's defaults, do not add border radius, do not
  add shadows, do not add transitions that aren't specified. Border radius is 0 everywhere.
- **Do not restyle to "modern" conventions.** The mid-2000s pixel look is the product's
  identity, not a placeholder.
- **Copy hex values from the token tables**, not from the screenshots. The screenshots are
  scaled captures.
- **Silkscreen is chrome only** — labels, tabs, badges, meters. Never body text, never code.
- **Never write a snippet body to a public record and label it private.** V1 ships public-only
  (see the decided privacy section below) — no `visibility` field, no `PUB`/`PRI` badge.
- Ask before adding screens, settings, or copy that isn't in `README.md`.

## Stack

Fixed by the scaffold. Do not swap these without asking.

| Concern | Choice | Why |
| --- | --- | --- |
| Build | Vite + TypeScript | no server needed; the app is a static SPA |
| UI | React 18 | matches the prototype's component decomposition |
| ATProto | `@atproto/api` | official client, typed XRPC |
| Auth | `@atproto/oauth-client-browser` | preferred; app password is the fallback path |
| Editor | CodeMirror 6 | replaces the prototype's textarea-overlay highlight trick |
| State | Zustand | flat store, matches the state shape in `README.md` |
| Local cache | `idb-keyval` | cold-start paint before the network resolves |
| Feed | native `WebSocket` to a jetstream instance | no library needed |

No CSS framework. No component library. Styling is plain CSS modules plus the custom
properties in `scaffold/src/styles/themes.css`, which is generated from the README's token
tables and is already complete for all four themes.

## Definition of done for any UI task

- Rendered result matches `README.md` and the relevant screenshot at 1× with no rounding,
  shadow, or gradient added.
- Every color comes from a `var(--token)`. No literal hex in component CSS except the
  fixed neutrals listed in the README.
- All four themes still look correct after the change — switch through them before claiming
  done.
- Keyboard reachable: tabs, tree rows, chips, and buttons are real `<button>`/`<input>`
  elements with visible focus, not click handlers on `<div>`.
- No console errors or unhandled promise rejections.

## Decided: private snippets — Option C for v1

Every snippet is public. The visibility control is removed from the compose panel and the
`PUB`/`PRI` badge disappears from the tree. No `visibility` field is written to records in v1.

The user wants the door left open to add A (client-side encryption) or B (separate non-public
collection) in a later version — so don't do anything in v1 that would make that harder than
it has to be (e.g. don't hardcode "always public" assumptions deep in the write path beyond
what Phase 5's AC requires), but don't build any speculative encryption/collection scaffolding
now either. When that phase starts, re-read the original A/B tradeoffs below.

- **A — client-side encryption.** `code` and `notes` are encrypted with a key derived from a
  user passphrase; the record stores ciphertext plus algorithm and salt. Title, language, and
  tags stay plaintext so the tree still works. Cost: key management, no cross-device recovery
  without the passphrase, no server-side search.
- **B — separate non-public collection.** Private snippets go to a collection the app agrees
  not to publish and the firehose filter excludes. Cost: honest but weak — still readable by
  anyone who enumerates the repo. Only acceptable if the UI says "unlisted", not "private".

## Decided: other open questions

- **Jetstream instance:** `jetstream2.us-east.bsky.network`. Wire this into
  `src/atproto/firehose.ts` in Phase 7.
- **`FOLLOWING` feed tab:** reads the user's real Bluesky follow graph
  (`app.bsky.graph.follow`), not a pixlalíma-local list. The `ALL PDS` / scrolling feed itself
  stays unscoped by the follow graph — jetstream subscribes by collection only, `FOLLOWING` is
  purely a client-side filter on top of that same stream.
- **Max snippet size:** ~64KB for `code`, per the README's own recommendation. Enforce
  client-side before the `putRecord`/`createRecord` call (Phase 5 AC).
- **NSID authority:** the user registered `pixlalima.com`. Per ATProto's reverse-domain NSID
  convention (the same pattern that makes Bluesky's own lexicons `app.bsky.*`, reversed from
  `bsky.app`), the collection becomes **`com.pixlalima.snippet`**, not `app.pixlalima.snippet`.
  This needs to be renamed throughout the scaffold before Phase 5 locks it in on-chain
  (irreversible once real records exist): `scaffold/lexicons/app.pixlalima.snippet.json` →
  `com.pixlalima.snippet.json`, the `$type`/collection string, and every reference in
  `src/atproto/`, `src/types.ts`, `src/store.ts`. Flag to the user if this mapping looks wrong
  before Phase 0 — it's a mechanical convention, not a re-derived guess, but worth a sanity
  check since it's hard to change later.

## Conventions

- Absolute imports from `src/` via the `@/` alias.
- One component per file, colocated `.module.css`.
- All XRPC calls live in `src/atproto/`. Components never construct an agent or call XRPC
  directly — they read the store and dispatch actions.
- Derived values (tree grouping, filtered feed, relative timestamps, meter strings) are
  computed in selectors at render time and never stored.
- Commit per phase in `BUILD_PLAN.md`, not per file.
