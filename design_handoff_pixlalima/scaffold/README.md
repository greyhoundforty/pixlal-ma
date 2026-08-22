# pixlalíma — scaffold

Starter repo for the design in `../README.md`. Copy this directory out as your project root.

```
npm install
npm run dev
```

## What is already done

- `src/styles/themes.css` — all four themes as complete custom-property sets, switched by
  `data-theme` on `<html>`. Generated from the design spec's token tables; treat it as
  authoritative and do not hand-edit values.
- `src/styles/base.css` — resets, the two keyframes, scrollbar styling, focus ring.
- `src/store.ts` — the state shape from the spec, as a Zustand store.
- `src/selectors.ts` — the derived values (tree grouping, feed filtering, timestamps,
  meters, record serialization), implemented.
- `src/atproto/` — module boundaries for session, records, and firehose. Signatures and
  requirements only; `tid.ts` is implemented.
- `lexicons/app.pixlalima.snippet.json` — the record schema.
- `src/App.tsx` — the three-column grid and working theme strip.

## What is not

Everything else. `src/components/` is empty on purpose — Phase 1 of `../BUILD_PLAN.md`
starts there.

## Layout

```
lexicons/app.pixlalima.snippet.json
src/
  main.tsx
  App.tsx
  App.module.css
  types.ts
  store.ts
  selectors.ts
  atproto/
    session.ts        auth, handle -> DID -> PDS
    records.ts        list / get / put / delete
    firehose.ts       jetstream subscription
    tid.ts            TID rkey generation
  components/         (empty — build here)
  styles/
    base.css
    themes.css
```
