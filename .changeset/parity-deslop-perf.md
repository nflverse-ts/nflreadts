---
"@nflverse/nflreadts": minor
---

Bring `@nflverse/nflreadts` into parity with `nflreadpy` v0.2.1 and `nflreadr` HEAD, cut dead code and runtime dependencies, and optimize data loader throughput and memory use:

- Add `loadTransactions()` (1990–roster year) and `loadEspnQbr()` (season and week levels, 2006–current).
- Implement `loadParticipation({ includePbp: true })`, `getCurrentWeek()` (schedule-based default + `useDate`), `getCurrentSeason({ roster: true })` (March 15 flip for rosters, weekly rosters, depth charts, transactions, and injuries upper bound), `loadSchedules()` default-all + `roof` cleaning, `loadOfficials()` 2001+ schema, `loadContracts()` `season_history`/`contract_history` + `.csv.gz` support, and `loadFfOpportunity()` Parquet default.
- Add `cleanTeamAbbrs()`, `cleanPlayerNames()`, `cleanHomeaway()`, `nflverseGameId()`, `teamAbbrMapping()`, `teamAbbrMappingNorelocate()`, `playerNameMapping()`, `getMetadata()`, and `clearCache()`.
- Export error classes (`NflReadError`, `DataNotFoundError`, `NetworkError`, `TimeoutError`, `RequestAbortedError`, `InvalidDataError`, `ValidationError`) and `ErrorCode` as runtime values; retry transient 404/408/429/5xx/timeouts with `Retry-After` support.
- Replace `ky` and `papaparse` with native `fetch` (shared byte-bounded LRU memory cache + optional Node.js filesystem cache + in-flight request coalescing), a zero-dependency RFC-4180 CSV parser (`NA`/`NULL`/`""` -> `null`), and `hyparquet@1.35.3` + `hyparquet-compressors` with monomorphic plain-object row materialization, columnar pre-filtering, and `columns` projection.
