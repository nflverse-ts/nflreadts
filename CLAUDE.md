# CLAUDE.md

Project guidelines for `@nflverse/nflreadts`.

## Scope and parity

- Maintain API and data parity with `nflreadpy` (Python) and `nflreadr` (R).
- All loaders live in `src/data/` and compose the three shared primitives in `src/data/internal.ts` (`loadPerSeason`, `loadFiltered`, `loadSnapshot`). Do not duplicate HTTP, cache, validation, or parsing logic in individual loader files.
- Keep runtime dependencies minimal (`@nflverse/types`, `hyparquet`, `hyparquet-compressors`). Use native `fetch` and `DecompressionStream`.

## Performance rules

- Keep raw compressed `ArrayBuffer`s in the shared byte-bounded LRU cache (`src/client/cache.ts`) so repeat calls, column projections, and different season filters share cached bytes without mutation hazards.
- Preserve columnar pre-filtering before row materialization in `src/utils/parse.ts` and the persistent `Object.prototype` row constructor for wide Parquet tables.
- Bound multi-season concurrency via `config.http.concurrency`.

## Verification

- `npm run validate` runs typecheck (including `tests/`), ESLint, Prettier check, and Vitest.
- `npm run build && node scripts/live-smoke.mjs` verifies every loader against live nflverse release assets.
- Stub `globalThis.fetch` in unit tests rather than mocking internal parser or HTTP modules.
