# Handoff: pixlalíma — ATProto snippet storage workbench

## Overview

pixlalíma is a code-snippet manager where every snippet is a record in the user's own
ATProto repository (their PDS), not in an app-owned database. The app is a three-pane
desktop workbench:

- **Left** — identity/session (handle + app password sign-in) and the user's snippet
  library as a collapsible tree grouped by language or by tag.
- **Center** — a blank canvas for composing a new snippet: metadata fields, tag chips,
  a syntax-highlighted code surface, markdown notes, and a serialized-record view.
  Saving writes a record to the user's PDS.
- **Right** — a live feed of public snippet records arriving from other PDSs via a
  jetstream/firehose subscription filtered to this app's collection, plus relay status.

Visual direction is deliberately mid-2000s pixel/web-zine (the reference is the
kaliber.net / K10k era): tinted columns divided by dotted rules, oversized pixel-font
column headings, small flat title bars with square icons, beveled tab strips, and
character-cell meters. Type is pixel-font for chrome labels only; content type is
conventional and fully legible.

## About the design files

`Pixlalima.dc.html` in this bundle is a **design reference created in HTML** — a
prototype demonstrating intended look, layout, and interaction. It is not production
code to copy. It runs on an internal streaming-component runtime (`<x-dc>` template +
a logic class); that runtime is an authoring convenience and has no bearing on the
target stack.

The task is to **recreate this design in the target codebase's existing environment**
using its established patterns, component library, and state conventions. If no
codebase exists yet, choose an appropriate stack — for this app that means a
TypeScript SPA (React or Svelte) plus `@atproto/api` and `@atproto/oauth-client-browser`
in the browser, with no backend of its own beyond an optional read-only firehose relay.

## Fidelity

**High-fidelity.** Colors, typography, spacing, and interaction behavior are final and
exact hex values are listed below. Recreate pixel-for-pixel using the target codebase's
libraries. Every color in the prototype resolves through a CSS custom property with the
default theme as its fallback; four complete themes ship with it.

All snippet titles, handles, and code bodies in the prototype are invented sample data.

---

## Screens / views

There is one screen — a fixed three-pane desktop workbench. Panes do not collapse or
reflow; the grid has a hard minimum width of 1220px and scrolls horizontally below that.

### Root structure

```
<page>                       background --page, min-height 100vh
  ├── theme strip            height ~35px, padding 8px 16px, border-bottom 1px dotted --lline
  └── grid                   display:grid; grid-template-columns: 328px minmax(520px,1fr) 372px
       ├── left column       padding 14px 16px 40px; background --lbg; border-right 1px dotted --ldot
       ├── center column     padding 14px 18px 40px; background --cbg; border-right 1px dotted --cdot
       └── right column      padding 14px 16px 40px; background --rbg
```

Every column is `min-height:100vh` and `align-items:start` on the grid, so the column
tints run the full viewport height regardless of content.

### Shared component patterns

These four patterns account for most of the UI. Build them once.

**1. Panel**
- Container: `border: 1px solid <col>line`, `background: #fff`, no radius, no shadow.
- Title bar: `display:flex; align-items:center; gap:7px; padding:5px 7px;
  background: <col>bar`. Contains a 12×12px square icon
  (`background: <col>barink; border: 1px solid <col>barline`), then a label in
  Silkscreen 11px / letter-spacing 1px / color `<col>barink`, uppercase. An optional
  right-aligned status sits in IBM Plex Mono 11px at a muted tint of the bar ink.
- Body: `padding` varies per panel (11–14px).

**2. Tab strip** (directly under a title bar)
- Strip: `display:flex; gap:2px; padding:4px 5px 0; background: <col>strip;
  border-bottom: 1px solid <col>line`.
- Tab: `padding:5px 11px; border:1px solid <col>line; border-bottom:none;
  font: Silkscreen 11px; letter-spacing:1px; cursor:pointer`.
- Active tab: `background:#fff` (reads as continuous with the panel body below).
- Inactive tab: `background: <col>tab` (left) or `<col>strip` (center/right).
- No animation on tab change.

**3. Field**
- Label: Silkscreen 10px, letter-spacing 1px, color `<col>bar`/`<col>ink`, uppercase,
  `margin-bottom:5px`.
- Input: `padding:7px 8px; border:1px solid <col>line; background:--page; outline:none`,
  no radius. Prose fields use Verdana 13–14px; identifier fields (filename, handle,
  code, tags) use IBM Plex Mono 13px.

**4. Character-cell meter**
- A string of `▮` (filled) and `▯` (empty) glyphs rendered in Silkscreen 12px with
  `letter-spacing:1px`. Used for repo size (4/16 filled), firehose throughput
  (`round(rate × 1.4)` of 12), and cursor lag (2/12). Not a div-based bar — the glyphs
  give the authentic pixel-cell look and cost nothing.

---

### Left column

Heading: `pixlalíma` in Silkscreen 25px, letter-spacing 1px, color `--lhead`,
`text-shadow: 1px 1px 0 #fff`; a `v0.4` label beside it in Silkscreen 10px, `--lhead2`.
Column gap between panels: 14px.

**Panel 1 — IDENTITY & SESSION**

Tabs: `SESSION` | `SIGN IN`. Both states are always reachable; the prototype defaults to
SESSION with a signed-in user, and both bodies render stacked in the body area.

Session body:
- 56×56px avatar tile: `border:1px solid --lline; background:--lbg; padding:4px`,
  a 6×6 CSS grid, `gap:1px`, cells painted `--lhead` for the face outline, `#4a4a42`
  for the eyes, `--accent2` for the mouth. This is a placeholder for a real
  pixel-art avatar or a blob-fetched profile image.
- Handle: IBM Plex Mono 14px / 600 / `--accent`. Sample: `@ryan.pixlalima.dev`.
- DID: IBM Plex Mono 11px / `#8d8479`, ellipsis-truncated. Sample: `did:plc:qk4h7z2vmrx6`.
- PDS host line: Verdana 11px `#6f675d` label + IBM Plex Mono `#3a3a32` value.
- Divider: `border-top: 1px dotted --ldot`, `padding-top:9px`.
- `REPO SIZE` row: label Silkscreen 10px `--link2`, value IBM Plex Mono 11px `#6f675d`
  (`412 KB / 2 MB`), then a 16-cell meter in `--accent2`.
- `LAST COMMIT` row: same treatment, value `rev <rev>`.

Sign-in body (below a second dotted divider):
- Caption `SIGN IN WITH YOUR HANDLE`, Silkscreen 10px `--link2`.
- Two inputs stacked, `gap:7px`: handle (`placeholder="handle.bsky.social"`) and
  app password (`type="password"`, `placeholder="app password"`).
- `AUTHENTICATE` button: `padding:6px 14px; border:1px solid --lbarline;
  background:--lbar; color:#fff; font: Silkscreen 11px; letter-spacing:1px`.
  Hover: `background:--link2`.
- Note to its right: Verdana 11px `#9b8f83`, `OAuth via PDS resolver`.

**Panel 2 — MY SNIPPETS**

Title bar shows `<n> records` right-aligned. Tabs: `LANGUAGE` | `TAG` — these switch how
the tree groups, not what it contains.

Group row: `display:flex; align-items:center; gap:8px; padding:7px 11px; cursor:pointer;
border-bottom:1px dotted --ldot2`. Hover `background:--lbg`.
- Caret: Silkscreen 11px `--accent2`, `width:24px; flex:none`, text `[+]` collapsed /
  `[-]` expanded. (The fixed 24px matters — narrower and the brackets collide with
  the name.)
- Name: IBM Plex Mono 13px / 500 / `#3a3a32`, `flex:1`.
- Count: Silkscreen 10px `#9b8f83`.

Snippet row (inside an expanded group): `padding:5px 11px 5px 30px` (the 30px left pad is
the indent), `background:--page`, hover `--lstrip`.
- Title: IBM Plex Mono 12px `#5c554c`, ellipsis-truncated.
- Visibility badge: Silkscreen 9px `--lbar`, text `PUB` or `PRI`.

Panel footer: `padding:7px 11px; background:--lstrip; border-top:1px solid --lline`,
IBM Plex Mono 10px `--link2`, text `app.pixlalima.snippet`.

Grouping rule: in LANGUAGE mode each snippet appears under exactly one group (its
`lang`); in TAG mode it appears under every one of its tags. Groups are sorted
alphabetically. Open/closed state is per group name and persists across mode switches.

---

### Center column

Heading in Silkscreen 25px `--chead` with `text-shadow:1px 1px 0 #fff`; the text changes
with the active tab — `new snippet` / `notes` / `record`. Subhead in IBM Plex Mono 11px
`--chead2`: `collection app.pixlalima.snippet · repo @<handle>`.

**Panel — COMPOSE RECORD** (title bar right side shows `rkey <tid>`)

Tabs: `CODE` | `NOTES` | `RECORD JSON`. The tab switches only the large text surface at
the bottom; all metadata fields stay visible and editable in every tab.

Metadata block: `padding:13px 14px 0; display:grid;
grid-template-columns: 1fr 200px; gap: 10px 14px`.
- `TITLE` — Verdana 14px text input, `placeholder="Untitled snippet"`.
- `LANGUAGE` — select, IBM Plex Mono 13px. Options: TypeScript, JavaScript, Python, Go,
  Rust, Bash, SQL. Drives both the syntax highlighter and the firehose language filter.
- `FILENAME` — IBM Plex Mono 13px input, `placeholder="snippet.ts"`.
- `VISIBILITY` — a pixel checkbox row, not a switch: bordered box
  (`border:1px solid --cline; background:--page; padding:6px 8px; cursor:pointer`)
  containing a 13×13px indicator (`border:1px solid --cbar`, filled `--cbar` when
  public, `--page` when private) and a Silkscreen 11px label reading
  `PUBLIC RECORD` or `PRIVATE (SELF ONLY)`.

Below the grid, full width, each `padding:12px 14px 0`:
- `DESCRIPTION` — Verdana 13px input, placeholder
  `One line on what this does and when to reach for it`.
- `TAGS` — a bordered box (`border:1px solid --cline; background:--page; padding:6px 7px`)
  laid out `display:flex; flex-wrap:wrap; gap:6px`. Each chip:
  `background:--cstrip; border:1px solid --cline; padding:3px 6px`, IBM Plex Mono 12px
  `--cink`, plus a Silkscreen 10px `X` in `--accent` that removes it. A borderless
  transparent input (`flex:1; min-width:130px`) trails the chips,
  `placeholder="add tag + enter"`.

**Code surface**
- Header row: left label Silkscreen 10px `--cbar` — `CODE · <language>`,
  `MARKDOWN NOTES`, or `SERIALIZED RECORD (READ ONLY)`. Right: IBM Plex Mono 11px
  `--chead2`, `<n> lines · <n> bytes`.
- Container: `position:relative; border:1px solid --cline; background:--ccode;
  min-height:300px`.
- Two stacked layers, both IBM Plex Mono 13px / line-height 1.65 / `white-space:pre` /
  `padding:10px 12px` — they must match exactly or the text ghosts:
  1. Highlight layer: `position:absolute; inset:0; overflow:auto; pointer-events:none`,
     a `<pre>` of tokenized HTML.
  2. Input layer: a `<textarea>` on top, `background:transparent; border:none;
     color:transparent; caret-color:--accent2; resize:vertical; overflow:auto`.
  In production, prefer a real editor (CodeMirror 6 / Monaco) themed to the tokens
  below rather than porting this overlay trick — but keep the exact token colors.

**Save bar**: `margin-top:13px; background:--cstrip; border-top:1px solid --cline;
padding:9px 14px; display:flex; align-items:center; gap:12px`.
- Primary button: `padding:8px 16px; border:1px solid --cbarline; background:--cbar;
  color:#fff; font: Silkscreen 11px; letter-spacing:1px`, hover `--cbarhover`.
  Label by state: `SAVE TO PDS` → `WRITING…` → `COMMITTED`.
- Status text, IBM Plex Mono 12px `--cbarline`, `flex:1`:
  - idle — `unsaved draft · held in local storage`
  - writing — `com.atproto.repo.putRecord → <pds host>`
  - done — `commit <rev> signed · firehose notified`
- `CLEAR CANVAS`, Silkscreen 10px `--accent`, right-aligned, resets all fields.

---

### Right column

Heading `firehose` in Silkscreen 25px `--rhead`; beside it IBM Plex Mono 11px `--rhead2`
showing `<n> ev/s`.

**Panel — PUBLIC SNIPPETS**
- Title bar carries a 9×9px live indicator on the right:
  `background:--rlive; border:1px solid --rbarline;
  animation: pxblink 1.4s steps(1,end) infinite` (opacity 1 → 0.25, hard step, no fade).
- Tabs: `ALL PDS` | `FOLLOWING` | `<LANG>` where `<LANG>` is the first 6 characters of
  the currently selected editor language, uppercased.
- Scroll region: `max-height: calc(100vh - 320px); overflow:auto`.
- Row: `display:grid; grid-template-columns: 1fr auto; gap:4px 10px; padding:8px 10px;
  border-bottom:1px dotted --rdot; cursor:pointer`, hover `--rhover`.
  - Top-left: title, Verdana 13px `--accent`, ellipsis-truncated.
  - Top-right: relative time, IBM Plex Mono 11px `--rhead2` (`12s`, `4m`, `2h`).
  - Bottom-left: author handle, IBM Plex Mono 11px `#7a746a`.
  - Bottom-right: language badge, Silkscreen 9px `--rink`, `background:--rstrip;
    border:1px solid --rhead; padding:2px 5px; justify-self:end`.
- A newly arrived row animates `pxflash 1.6s ease-out 1` — `background: #fff6bf → transparent`.
  Only the newest row is marked fresh; the flash is not re-triggered on re-render.

**Panel — RELAY STATUS**
- Throughput meter: 12 cells in `--accent2`, label `EVENTS/S`.
- Lag meter: 12 cells in `--cbar`, label `CURSOR LAG`.
- Footer block above a dotted divider, IBM Plex Mono 11px `#7a746a`, line-height 1.6:
  `jetstream.pixlalima.dev` / `collection filter: app.pixlalima.snippet`.

---

### Theme strip

`display:flex; align-items:center; gap:10px; padding:8px 16px; background:--page;
border-bottom:1px dotted --lline`. A `THEME` label in Silkscreen 10px `#9b8f83`, then
four swatch buttons in a `gap:6px` row, then the active theme's display name
right-aligned in IBM Plex Mono 11px `#9b8f83`.

Swatch button: `display:flex; align-items:center; gap:7px; padding:4px 8px 4px 5px;
border:1px solid <active ? #5c554c : #d4d0c4>;
background:<active ? #fff : transparent>; cursor:pointer`. Inside: three abutting
11×11px chips (`border:1px solid #8f8f86`, no left border on chips 2 and 3) showing the
theme's left/center/right bar colors, then the theme name in Silkscreen 10px `#5c554c`.

---

## Interactions & behavior

| Trigger | Result |
| --- | --- |
| Click theme swatch | Rewrites the custom-property set on the root element; whole UI retints instantly, no transition |
| Click `SESSION` / `SIGN IN` tab | Switches active tab styling on the identity panel |
| Click `AUTHENTICATE` | Prototype only flips to the SESSION tab. In production: resolve handle → DID → PDS, then create a session |
| Click `LANGUAGE` / `TAG` | Regroups the tree; open/closed state per group name is preserved |
| Click group row | Toggles that group open/closed |
| Click snippet row | Loads title, language, tags, and visibility into the center canvas and switches to the CODE tab |
| Click `CODE` / `NOTES` / `RECORD JSON` | Swaps the text surface; `RECORD JSON` is read-only (edits are dropped) |
| Type in tag input + `Enter` | Appends the trimmed value (leading `#` stripped), dedupes, clears the input |
| `Backspace` in an empty tag input | Removes the last chip |
| Click a chip's `X` | Removes that tag |
| Click the visibility row | Toggles public/private |
| Click `SAVE TO PDS` | Ignored if not idle. Sets `writing`, waits ~900ms, then sets `done`, mints a new rev, prepends the snippet to the library, force-opens its language group, and returns to `idle` after 3200ms |
| Click `CLEAR CANVAS` | Empties title, filename, description, tags, code, and notes; returns to the CODE tab |
| Feed tab `ALL PDS` / `FOLLOWING` / `<LANG>` | Filters the feed client-side. `FOLLOWING` filters on a follow list; `<LANG>` filters on exact language match with the editor's language |
| Click a feed row | Forks it into the canvas: copies title and language, sets filename to `forked.<ext>`, sets description to `Forked from <handle>`, switches to the CODE tab. Does not copy the body (the prototype has no bodies for feed items — production should fetch the record via `getRecord`) |
| Feed timer | Prepends one new event every `max(1200, 9000 / feedSpeed)` ms; list capped at 40 items |
| Rate timer | Updates the displayed events/sec every 2600ms |

There are no modals, no toasts, no route changes, and no responsive breakpoints.

Loading and error states that the prototype fakes and production must implement for real:
sign-in pending/failure (bad handle, bad app password, unreachable PDS), library fetch
pending/empty/failure, write failure (401 expired session, 429 rate limit, 413 record too
large), and firehose disconnect (the live indicator should stop blinking and the relay
meters should zero out).

---

## State management

```
theme          't1'|'t2'|'t3'|'t4'            active palette
idTab          'session'|'signin'
treeTab        'lang'|'tag'                   tree grouping mode
openGroups     Record<string, boolean>        keyed by group NAME, not index
editorTab      'code'|'notes'|'meta'
feedTab        'all'|'following'|'lang'

title, filename, desc, lang    strings         draft metadata
tags           string[]
tagDraft       string                          uncommitted tag input
vis            boolean | undefined             undefined = fall back to the default-visibility setting
code, notes    strings                         draft bodies

saveState      'idle'|'writing'|'done'
lastRev        string
mine           Snippet[]                       the user's library
feed           FeedEvent[]                     newest first, cap 40, each with a `fresh` flag
rate           number                          displayed events/sec
```

Derived per render (do not store): tree groups, filtered feed, relative timestamps,
meter strings, tab background colors, the serialized record JSON, and the highlighted code.

Configurable settings exposed in the prototype: `feedSpeed` (1–8, default 3),
`showRelay` (boolean, default true), `defaultVisibility` (`public`|`private`,
default `public`).

### Data fetching (production)

- **Sign in** — `com.atproto.identity.resolveHandle` → DID → DID doc → PDS endpoint →
  `com.atproto.server.createSession` (app password) or the OAuth browser client.
  Prefer OAuth; keep app-password entry as a fallback for self-hosted PDSs.
- **Library** — `com.atproto.repo.listRecords` on `app.pixlalima.snippet` for the
  session DID, paginated by cursor. Group in memory. Cache in IndexedDB keyed by
  DID + rev so a cold start paints before the network resolves.
- **Save** — `com.atproto.repo.putRecord` with an idempotent rkey so a retry cannot
  fork the record; use `createRecord` only for a brand-new snippet with a fresh TID
  rkey. Read the returned `commit.rev` into `lastRev`.
- **Delete** — `com.atproto.repo.deleteRecord`.
- **Feed** — a jetstream WebSocket (`wantedCollections=app.pixlalima.snippet`), with
  reconnect and exponential backoff, persisting the cursor so a reconnect replays the
  gap. Resolve DIDs to handles through a cached batch lookup. Drop events whose record
  fails lexicon validation.
- **Private snippets** — a record in a public repo is world-readable. `PRIVATE (SELF
  ONLY)` therefore means either a client-side-encrypted `code` field or a separate
  non-public collection. Decide this before building; the prototype does not model it,
  and shipping a `visibility: private` flag on plaintext public records would be
  actively misleading.

### Suggested lexicon

`app.pixlalima.snippet`, rkey = TID:

```json
{
  "$type": "app.pixlalima.snippet",
  "title": "string, required, max 200 graphemes",
  "filename": "string, optional",
  "lang": "string, required, enum of supported languages",
  "description": "string, optional, max 500 graphemes",
  "code": "string, required, max ~64KB",
  "notes": "string, optional, markdown",
  "tags": ["string, max 16 entries, lowercased, no leading #"],
  "visibility": "public | private",
  "createdAt": "datetime, required",
  "updatedAt": "datetime, optional"
}
```

---

## Design tokens

Every color is a CSS custom property on the root element with the default (kaliber)
value as its `var()` fallback, so the default theme paints even before the theme state
resolves. Prefix key: `l*` = left column, `c*` = center, `r*` = right.

### Default theme — kaliber 2004

| Token | Value | Used for |
| --- | --- | --- |
| `--page` | `#fffdf7` | page background, input fields |
| `--lbg` | `#fdf1f3` | left column background, row hover |
| `--ldot` | `#e8bfc7` | left dotted rules |
| `--ldot2` | `#f0d6db` | tree row dividers, title-bar status ink |
| `--lline` | `#cf9aa6` | left panel borders |
| `--lbar` | `#995e6b` | left title bars, buttons |
| `--lbarline` | `#8a5f6a` | left title-bar icon and button borders |
| `--lbarink2` | `#fdf1f3` | left title-bar status text |
| `--lhead` | `#efb3c0` | left pixel heading, avatar pixels |
| `--lhead2` | `#b44b64` | version label |
| `--lstrip` | `#f6e3e7` | left tab strip, panel footer |
| `--ltab` | `#eccdd4` | inactive left tab |
| `--link` | `#7d3f4c` | left tab text |
| `--link2` | `#875a65` | left field labels, button hover |
| `--accent` | `#8f2b3c` | handle, feed titles, destructive text |
| `--accent2` | `#b8384a` | carets, caret color, meters, string tokens |
| `--cbg` | `#f4f8ee` | center column background |
| `--cdot` | `#c6d9b4` | center dotted rule |
| `--cline` | `#a9b39a` | center panel and field borders |
| `--cbar` | `#657056` | center title bar, primary button, field labels |
| `--cbarline` | `#5c6650` | center icon/button borders, status text |
| `--cbarink` | `#eef2e4` | center title-bar text and icon fill |
| `--cbarink2` | `#edf1e5` | center title-bar status text |
| `--cbarhover` | `#6b7659` | primary button hover |
| `--chead` | `#b3cfa0` | center pixel heading |
| `--chead2` | `#647753` | center subhead, counters |
| `--cstrip` | `#dfe6d4` | center tab strip, save bar, tag chips |
| `--cink` | `#3f4834` | center tab text, chip text |
| `--ccode` | `#fffef9` | code surface background |
| `--rbg` | `#fbfae7` | right column background |
| `--rline` | `#b5b073` | right panel borders |
| `--rbar` | `#5f6b78` | right title bars |
| `--rbarline` | `#4c5765` | right icon borders |
| `--rbarink` | `#eaeef2` | right title-bar text and icon fill |
| `--rbarink2` | `#eaeef2` | right title-bar status text |
| `--rhead` | `#dcd894` | right pixel heading, badge borders |
| `--rhead2` | `#767145` | events/sec, timestamps |
| `--rstrip` | `#f1efdc` | right tab strip, language badges |
| `--rink` | `#6b6636` | right tab text, badge text |
| `--rdot` | `#e0dcb4` | feed row dividers |
| `--rhover` | `#fdfce9` | feed row hover |
| `--rlive` | `#9fd18a` | blinking live indicator |

Fixed neutrals, not themed: `#fff` (panel bodies, active tabs), `#3a3a32` (body text),
`#5c554c`, `#6f675d`, `#7a746a`, `#7d756a`, `#7c7064` (descending muted text),
`#4a4a42` (avatar eyes), `#8f8f86` and `#d4d0c4` and `#5c554c` (swatch borders).
Scrollbars: track `#f2f0e4`, track border `#ded9c4`, thumb `#c9d4ba` with a `#97a487`
border, 12px wide.

**Phase 8 contrast pass (2026-08-13):** the values above are post-fix — the mockup's
originals didn't clear 4.5:1 for several small-text pairings in every theme. Darkened
(or, for the two new `*ink2` tokens, lightened) against their actual rendering
background until each theme cleared 4.5:1 for text and 3:1 for the two meter glyphs and
the focus ring: `--lbar`/`--cbar`/`--rbar` (title-bar text, field labels, and — as a
background — button text all ride on these three), `--link2`, `--lhead2`/`--chead2`/
`--rhead2`, and the fixed `--ink-5`/`--ink-6`. Added `--lbarink2`/`--rbarink2` so the
left/right title-bar status text has a real token instead of `opacity: 0.75` on the
title-bar ink (the same opacity trick `--cbarink2` already avoided) — opacity was
itself the reason those two failed even after the bar darkened enough for everything
else. The Authenticate and Save-to-PDS buttons' focus ring also needed its own fix:
`:focus-visible`'s default `--accent` outline nearly disappears against `--lbar`/
`--cbar` (as low as 1.06:1), so those two buttons override `outline-color` to `#fff` —
the same white already used for their own button text, which was already known to
contrast reliably there. Every other theme's equivalent tokens moved by the same
reasoning; see `src/styles/themes.css` for the exact per-theme values.

Syntax token colors: comment `#94a586`, string `--accent2`, number `#8a5da8`,
keyword `#2f6b8f` at weight 500, plain `#3a3a32`.

### Alternate themes

Only the tokens that change are worth reading; each theme is a full replacement of the
map above. The three bar colors are what the swatch previews.

Per-theme `*ink2` note: `lbarink2` and `rbarink2` are the same value as `lbarink` and
`rbarink` respectively in every theme below — see the Phase 8 note above for why they're
still separate tokens.

- **moonlight** — page `#fbfcff`; left blue (`lbg #eef2fb`, `lline #a8b8d8`,
  `lbar #5d6e91`, `lbarline #576885`, `lhead #b8c8e8`, `lhead2 #536ea2`,
  `lstrip #e2e9f7`, `ltab #ccd8ee`, `link #3d4d6b`, `link2 #596885`, `ldot #c6d3ea`,
  `ldot2 #dbe3f3`); accents `#2f4a75` / `#4a6fa5`; center lavender (`cbg #f3f1fa`,
  `cdot #cfc8e4`, `cline #a99ec2`, `cbar #70658b`, `cbarline #564d70`,
  `cbarink #efecf7`, `cbarink2 #eeeaf6`, `cbarhover #685e82`, `chead #c3b8dd`,
  `chead2 #74649a`, `cstrip #e2ddef`, `cink #413a58`, `ccode #fffdff`); right mint
  (`rbg #eef7f6`, `rline #9dbdb6`, `rbar #56716d`, `rbarline #3f5b56`,
  `rbarink #e6f2f0`, `rhead #a9cfc8`, `rhead2 #4f766e`, `rstrip #ddeceb`,
  `rink #3f5b56`, `rdot #cbe0dc`, `rhover #f4fbfa`, `rlive #8fd0bc`).
- **amber** — page `#fffaf1`; left tan (`lbg #fbf1e4`, `ldot #e8cfae`, `lline #d6b48c`,
  `lbar #8d6641`, `lbarline #7c5533`, `lhead #e8bf8e`, `lhead2 #8f6435`,
  `lstrip #f5e6d2`, `ltab #eed9bd`, `link #7c4f28`, `link2 #826240`, `ldot2 #f0dfc8`);
  accents `#a8402a` / `#c0562f`; center olive-gold (`cbg #f8f5e9`, `cdot #d9d0ab`,
  `cline #bcae86`, `cbar #7d6e47`, `cbarline #655a36`, `cbarink #f7f3e4`,
  `cbarink2 #f7f4eb`, `cbarhover #736540`, `chead #ddd0a0`, `chead2 #796d4b`,
  `cstrip #ece5cf`, `cink #4c4426`, `ccode #fffdf4`); right taupe (`rbg #f5f0ea`,
  `rline #c3b0a0`, `rbar #7a685a`, `rbarline #584a3f`, `rbarink #f3ece5`,
  `rhead #d8c4ae`, `rhead2 #80695a`, `rstrip #ece2d6`, `rink #6b5a4c`,
  `rdot #ddd0c2`, `rhover #fdf8f1`, `rlive #c8a35a`).
- **greyprint** — page `#fafaf8`; left grey (`lbg #f2f2ef`, `ldot #d4d4cc`,
  `lline #b6b6ad`, `lbar #6e6e66`, `lbarline #4c4c46`, `lhead #c9c9c1`,
  `lhead2 #6e6e65`, `lstrip #e6e6e0`, `ltab #d5d5cd`, `link #44443e`, `link2 #65655e`,
  `ldot2 #dedcd4`); accents `#a3253a` / `#c22f45` (the single chromatic note);
  center grey (`cbg #f6f6f3`, `cdot #d0d0c8`, `cline #adada4`, `cbar #5b5b54`,
  `cbarline #3d3d38`, `cbarink #f0f0ec`, `cbarink2 #dcdcd6`, `cbarhover #4a4a44`,
  `chead #c2c2ba`, `chead2 #707068`, `cstrip #e3e3dd`, `cink #3a3a35`,
  `ccode #fffffd`); right slate-grey (`rbg #f1f1ee`, `rline #b0b0a7`, `rbar #4f4f4a`,
  `rbarline #343430`, `rbarink #eeeeea`, `rhead #bebeb6`, `rhead2 #6c6c67`,
  `rstrip #e2e2dc`, `rink #4a4a44`, `rdot #d6d6ce`, `rhover #fbfbf8`,
  `rlive #7fa88a`).

(greyprint's `lbar`/`cbar`/`rbar`/`cbarink2` were already passing and are unchanged from
the mockup; only `lhead2`, `link2`, `chead2`, and `rhead2` needed darkening there.)

### Typography

| Role | Family | Size / weight | Tracking |
| --- | --- | --- | --- |
| Column headings | Silkscreen | 25px / 400 | 1px, `text-shadow: 1px 1px 0 #fff` |
| Title-bar labels | Silkscreen | 11px / 400 | 1px, uppercase |
| Tab labels | Silkscreen | 11px / 400 | 1px, uppercase |
| Field labels | Silkscreen | 10px / 400 | 1px, uppercase |
| Badges | Silkscreen | 9px / 400 | 1px, uppercase |
| Meters | Silkscreen | 12px / 400 | 1px |
| Prose / titles | Verdana, Geneva, sans-serif | 13–14px / 400 | normal |
| Handle | IBM Plex Mono | 14px / 600 | normal |
| Code & identifiers | IBM Plex Mono | 13px / 400, line-height 1.65 | normal |
| Metadata, counters | IBM Plex Mono | 10–12px / 400 | normal |

Fonts: `Silkscreen` (400, 700) and `IBM Plex Mono` (400, 500, 600) from Google Fonts;
Verdana is a system stack. Silkscreen is a bitmap-style face — never scale it to
non-integer sizes and never use it for anything a user has to read in quantity.

### Spacing and geometry

Spacing values in use: 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 30, 40px.
Column widths: 328 / flexible (min 520) / 372px. Grid minimum: 1220px.

**Border radius is 0 everywhere. There are no shadows and no gradients.** All borders
are 1px; dividers between and inside columns are `1px dotted`. Every retro cue comes
from flat fills, 1px lines, dotted rules, and the pixel typeface — resist adding
rounding, elevation, or easing that isn't listed here.

### Animation

Two keyframes only, both intentionally un-smooth:

```css
@keyframes pxflash { 0% { background: #fff6bf; } 100% { background: transparent; } }
@keyframes pxblink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.25; } }
```

`pxflash 1.6s ease-out 1` on a newly arrived feed row; `pxblink 1.4s steps(1,end)
infinite` on the live indicator. Tab switches, theme switches, and hover states have no
transition — they snap.

---

## Assets

No image files. Everything is CSS, text glyphs, and two web fonts:

- The 56×56px avatar is a 6×6 CSS grid of colored divs — a stand-in for a real
  pixel-art avatar or a profile blob fetched from the PDS.
- Panel title-bar icons are 12×12px bordered squares. The identity panel's icon is a
  2×2 checkerboard; the rest are plain. If you want per-panel iconography, a small
  sprite sheet of 12×12 1-bit icons would be the period-correct approach.
- Meters and carets are text glyphs: `▮` `▯` `[+]` `[-]` `X`.
- The reference screenshot that set the visual direction is not redistributable; treat
  it as inspiration only. Do not reproduce its logos, mascots, or wordmarks.

## Screenshots

`screenshots/` holds the full three-pane layout in each of the four themes, captured at
the same state so they diff cleanly against each other:

- `kaliber-2004-default.png`
- `moonlight.png`
- `amber.png`
- `greyprint.png`

They are scaled captures — read exact values from the token tables above, not from pixels
in these images.

## Files

- `CLAUDE.md` — agent instructions: read order, ground rules, fixed stack, definition of
  done, and the blocking decisions that need a human answer. **Start here.**
- `BUILD_PLAN.md` — nine phases, each with acceptance criteria.
- `scaffold/` — runnable starter repo: Vite + React + TypeScript, the complete four-theme
  token stylesheet, the typed store and derived selectors, ATProto module boundaries, and
  the snippet lexicon.

- `Pixlalima.dc.html` — the full three-pane prototype: all four themes, the snippet
  tree, the compose canvas with live syntax highlighting, and the simulated firehose.
  Open it directly in a browser.
