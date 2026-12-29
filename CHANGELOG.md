# @nflverse/nflreadts

## 0.7.0

### Minor Changes

- 21c48c9: Bring `@nflverse/nflreadts` into parity with `nflreadpy` v0.2.1 and `nflreadr` HEAD, cut dead code and runtime dependencies, and optimize data loader throughput and memory use:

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

## 0.6.0

### Minor Changes

- b7e2556: Export the datetime utilities from the package entry point. `getCurrentSeason()`, `getSeasonFromDate()`, `getSeasonFlipDate()` (the Wednesday-after-Labor-Day flip), `getCurrentWeek()`, season/week range generators, and the date helpers are now part of the public API, plus a `mostRecentSeason` alias matching nflreadr's `most_recent_season()`. Previously these existed internally but were not exported, forcing consumers to reimplement the season flip rule.

## 0.5.0

### Minor Changes

- 4bb28d5: Parquet-first defaults, current-generation schemas, and the shared types foundation.
  - **Parquet is now the default format** for all nflverse-data loaders, matching nflreadpy. Pass `{ format: 'csv' }` to keep the old behavior. Companion-source loaders (DynastyProcess, ffopportunity) keep their fixed upstream formats.
  - **`PlayerRecord` regenerated for players v2** (nflverse rebuild, Sept 2025) and **`DepthChartRecord` regenerated for the date-level, ESPN-sourced depth charts** — both derived from the live assets.
  - **Season detection now flips on the Wednesday after Labor Day**, matching nflreadr's `most_recent_season()`. New `getSeasonFlipDate()` utility exported.
  - **`@nflverse/types` is now the foundation dependency**: core types (`Season`, `Week`, `SeasonType`, `Position`, ...) and shared constants (`NFL_TEAMS`, `MIN_SEASON`, ...) are re-exported from the shared package, so all nflverse TypeScript packages agree on one definition. No import changes needed.

## 0.4.0

### Minor Changes

- b023183: Full loader parity with nflreadpy: 16 new data loaders, all live-verified against current assets.

  New nflverse-data loaders: `loadTeamStats` (summary levels like player stats), `loadRostersWeekly` (2002+), `loadInjuries` (2009+), `loadSnapCounts` (2012+), `loadFtnCharting` (2022+, FTN Data via nflverse, CC-BY-SA 4.0), `loadDraftPicks` (1980+), `loadCombine` (2000+), `loadContracts` (OTC; parquet default, no csv upstream), `loadOfficials` (2015+), `loadTrades` (2002+), `loadNextgenStats` (2016+, one file per stat type, parquet-only upstream), `loadPfrAdvstats` (2018+, week/season levels x pass/rush/rec/def).

  New companion-source loaders: `loadFfPlayerids` (DynastyProcess ID crosswalk), `loadFfRankings` (FantasyPros via DynastyProcess; draft/week/all), `loadFfOpportunity` (ffverse expected fantasy points; weekly/pbp_pass/pbp_rush, latest/v1.0.0).

  Also: shared loader internals replace per-loader HTTP/parse boilerplate, and a scheduled live-canary workflow now runs every loader against real assets twice a week so upstream drift can never hide behind mocked tests again.

- 76b8457: Repoint all loaders at current nflverse-data assets (live-verified against the 2025 nflverse reorganization):
  - `loadPlayerStats` now reads the `stats_player` release; `summaryLevel` selects the pre-aggregated file (`week`/`reg`/`post`/`reg+post`) and client-side aggregation was removed. `PlayerStatsRecord` matches the live 115-column schema (renames: `passing_interceptions`, `sacks_suffered`, `sack_yards_lost`; new: `passing_cpoe`, `wopr`, return/penalty/gwfg fields, and more).
  - `loadSchedules` fetches the single all-seasons `games` file and filters requested seasons (per-season `sched_{year}` assets never existed).
  - `loadTeams` reads `teams_colors_logos`; `current: true` keeps the 32 active franchise abbreviations.
  - `loadParticipation` reads the `pbp_participation` release and caps availability at the most recently completed season (FTN delivers after each postseason).
  - `buildWeeklyRosterUrl` points at the `weekly_rosters` release tag.
  - New `buildTeamStatsUrl` for the `stats_team` release.
