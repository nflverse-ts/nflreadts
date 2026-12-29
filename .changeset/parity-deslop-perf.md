---
"@nflverse/nflreadts": minor
---

Bring `@nflverse/nflreadts` into parity with `nflreadpy` v0.2.1 and `nflreadr` HEAD, cut dead code and runtime dependencies, and optimize data loader throughput and memory use:

### Features & improvements
- Add `loadTransactions()` (1990–roster year) and `loadEspnQbr()` (season and week levels, 2006–current).
- Implement `loadParticipation({ includePbp: true })` (with `columns` projection), `getCurrentWeek()` (schedule-based default + `useDate`), `getCurrentSeason({ roster: true })` (March 15 flip for rosters, weekly rosters, depth charts, transactions, and injuries upper bound), `loadSchedules()` `roof` cleaning, `loadOfficials()` 2001+ schema, `loadContracts()` `season_history`/`contract_history` + `.csv.gz` support, and `loadFfOpportunity()` Parquet default with numeric coercion.
- Add `cleanTeamAbbrs()`, `cleanPlayerNames()`, `cleanHomeaway()`, `nflverseGameId()`, `teamAbbrMapping()`, `teamAbbrMappingNorelocate()`, `playerNameMapping()`, `getMetadata()`, and `clearCache()`.
- Export error classes (`NflReadError`, `DataNotFoundError`, `NetworkError`, `TimeoutError`, `RequestAbortedError`, `InvalidDataError`, `ValidationError`) and `ErrorCode` as runtime values; retry transient 404/408/429/5xx/timeouts with `Retry-After` support and per-chunk idle timeout.
- Replace `ky` and `papaparse` with native `fetch` (shared byte-bounded LRU memory cache + optional Node.js filesystem cache + in-flight request coalescing), a zero-dependency RFC-4180 CSV parser (`NA`/`NULL`/`""` -> `null`), and `hyparquet@1.35.3` + `hyparquet-compressors` with monomorphic plain-object row materialization, columnar pre-filtering, and `columns` projection.

### Breaking changes
- **Node.js requirement:** Minimum supported Node.js raised from `>=18.0.0` to `>=20.0.0`.
- **`getCurrentWeek()` is now async:** Changed from synchronous `getCurrentWeek(season?)` to `async getCurrentWeek(options?: CurrentWeekOptions)` using live schedule data by default (matching `nflreadr` and `nflreadpy`). Synchronous date-based calculation is exported as `getCurrentWeekByDate()`.
- **Removed 18 unused/internal public exports:** `RateLimitError`, `validateSeasonTypeInput`, runtime type guards (`isAnyTeamAbbrType`, `isNonEmptyString`, `isNonNegativeInteger`, `isPositiveInteger`, `isSeasonType`, `isSeasonTypeType`, `isTeamAbbrType`, `isWeekType`), coercion helpers (`coerceToArray`, `coerceToInteger`, `coerceToNumber`, `coerceToString`, `coerceToUppercase`), and sanitization helpers (`sanitizeArray`, `sanitizeNumber`, `sanitizeString`).
- **Config & option cleanups:** Removed `dataSources.mirrors` and previously ignored `LoadOptions` fields (`limit`, `offset`, `sortBy`, `sortOrder`). Default HTTP retries changed from `3` to `2` (3 total attempts) and default cache TTL changed from `1h` (`3600000` ms) to `24h` (`86400000` ms).
- **Loader defaults & date helpers aligned with upstream:** `loadSchedules()` defaults to all seasons instead of current season; `loadFfOpportunity()` defaults to `parquet` instead of `csv`; empty `seasons: []` now returns a `ValidationError`; `getSeasonStartDate()`, `getSeasonEndDate()`, and `isDateInSeason()` now use the Wednesday after Labor Day through February 15 (previously September 1 through January 10).
- **Publish note:** Publish `@nflverse/types@0.2.0` first, then bump `dependencies["@nflverse/types"]` from `^0.1.1` to `^0.2.0` in a follow-up.
