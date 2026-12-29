# @nflverse/nflreadts

TypeScript port of [`nflreadpy`](https://github.com/nflverse/nflreadpy) (v0.2.1) and [`nflreadr`](https://github.com/nflverse/nflreadr) for loading NFL data from the nflverse repositories.

## Install

```bash
npm install @nflverse/nflreadts
```

Requires Node.js 20+ or a modern browser with `fetch` and `DecompressionStream`.

## Quick start

```typescript
import {
  cleanPlayerNames,
  cleanTeamAbbrs,
  getCurrentWeek,
  getMetadata,
  loadPbp,
  loadTransactions,
  nflverseGameId,
} from '@nflverse/nflreadts';

// Column projection reads only the requested Parquet columns
const pbp = await loadPbp(2025, {
  columns: ['play_id', 'game_id', 'posteam', 'epa', 'play_type'],
});

if (pbp.ok) {
  console.log(pbp.value.length, getMetadata(pbp.value));
}

const tx = await loadTransactions(2025);
const week = await getCurrentWeek();
const gameId = nflverseGameId(2025, 1, 'KC', 'Bills'); // "2025_01_KC_BUF"
const team = cleanTeamAbbrs('AZ'); // "ARI"
const player = cleanPlayerNames('Marvin Harrison Jr'); // "Marvin Harrison"
```

## Loaders

Every loader returns `Promise<Result<T[], NflReadError>>`, defaults to Parquet where published, and accepts `{ format, columns, cache, cacheTtl, forceRefresh, signal }`.

| Loader | Default seasons | Available | Notes |
| --- | --- | --- | --- |
| `loadPbp(seasons?, opts?)` | current | 1999–current | Play-by-play |
| `loadPlayerStats(seasons?, opts?)` | current | 1999–current | `summaryLevel`: `'week' \| 'reg' \| 'post' \| 'reg+post'` |
| `loadTeamStats(seasons?, opts?)` | current | 1999–current | `summaryLevel`: `'week' \| 'reg' \| 'post' \| 'reg+post'` |
| `loadSchedules(seasons?, opts?)` | all | all | Cleans `roof` (preserves `'retractable'`) |
| `loadTeams(opts?)` | snapshot | all | `current: true` (default) returns 32 franchises |
| `loadPlayers(opts?)` | snapshot | all | nflverse players v2 |
| `loadRosters(seasons?, opts?)` | roster year | 1920–roster year | Flips March 15 |
| `loadRostersWeekly(seasons?, opts?)` | roster year | 2002–roster year | Flips March 15 |
| `loadDepthCharts(seasons?, opts?)` | roster year | 2001–roster year | Flips March 15; weekly (2001–2024), dated ESPN (2025+) |
| `loadParticipation(seasons?, opts?)` | latest available | 2016–latest | `includePbp: true` inner-joins PBP on `(nflverse_game_id, play_id)` |
| `loadInjuries(seasons?, opts?)` | current | 2009–roster year | Allows upcoming season in preseason |
| `loadSnapCounts(seasons?, opts?)` | current | 2012–current | PFR snap counts |
| `loadFtnCharting(seasons?, opts?)` | current | 2022–current | FTN charting (CC-BY-SA 4.0) |
| `loadTransactions(seasons?, opts?)` | roster year | 1990–roster year | Player transactions (flips March 15) |
| `loadEspnQbr(seasons?, opts?)` | current | 2006–current | `summaryType`: `'season'` (default) or `'week'` |
| `loadDraftPicks(seasons?, opts?)` | all | 1980–present | Single file, pre-filtered by season |
| `loadCombine(seasons?, opts?)` | all | 2000–present | Single file, pre-filtered by season |
| `loadContracts(opts?)` | snapshot | all | OverTheCap contracts (`season_history`, `contract_history`); CSV uses `.csv.gz` |
| `loadOfficials(seasons?, opts?)` | all | 2001–current | Official game reports (`official_id`, `game_id`) |
| `loadTrades(seasons?, opts?)` | all | 2002–present | Single file, pre-filtered by season |
| `loadNextgenStats(seasons?, opts?)` | all | 2016–current | `statType`: `'passing' \| 'receiving' \| 'rushing'` |
| `loadPfrAdvstats(seasons?, opts?)` | current | 2018–current | `statType`: `'pass' \| 'rush' \| 'rec' \| 'def'`, `summaryLevel`: `'week' \| 'season'` |
| `loadFfPlayerids(opts?)` | snapshot | all | DynastyProcess player IDs (CSV) |
| `loadFfRankings(type?, opts?)` | snapshot | all | `'draft' \| 'week' \| 'all'` |
| `loadFfOpportunity(seasons?, opts?)` | current | 2006–current | `statType`, `modelVersion`; defaults to Parquet |

## Utilities

- **Season and week:** `getCurrentSeason({ roster? })`, `mostRecentSeason`, `getCurrentWeek({ useDate? })`, `getCurrentWeekByDate`, `getSeasonFromDate`, `getSeasonFlipDate`.
- **Cleaning and IDs:** `cleanTeamAbbrs`, `cleanPlayerNames`, `cleanHomeaway`, `nflverseGameId`, `teamAbbrMapping`, `teamAbbrMappingNorelocate`, `playerNameMapping`.
- **Metadata and cache:** `getMetadata(rows)`, `clearCache()`.
- **Errors and Results:** runtime classes `NflReadError`, `DataNotFoundError`, `NetworkError`, `TimeoutError`, `RequestAbortedError`, `InvalidDataError`, `ValidationError`, `ErrorCode`, and `Ok` / `Err` / `unwrap` / `unwrapOr`.

## Configuration and caching

```typescript
import { clearCache, configure } from '@nflverse/nflreadts';

configure({
  http: { timeout: 30_000, retries: 2, concurrency: 6 },
  cache: {
    enabled: true,
    ttl: 86_400_000, // 24 hours
    maxBytes: 128 * 1024 * 1024,
    storage: 'filesystem', // or 'memory' (default)
    cacheDir: '~/.cache/nflreadts',
  },
});

await clearCache();
```

In Node.js, `NFLREADTS_*` environment variables (`NFLREADTS_HTTP_TIMEOUT`, `NFLREADTS_HTTP_RETRIES`, `NFLREADTS_HTTP_CONCURRENCY`, `NFLREADTS_CACHE_ENABLED`, `NFLREADTS_CACHE_TTL`, `NFLREADTS_CACHE_MAX_SIZE`, `NFLREADTS_CACHE_MAX_BYTES`, `NFLREADTS_CACHE_STORAGE`, `NFLREADTS_CACHE_DIR`, `NFLREADTS_DATA_SOURCE_BASE_URL`, `NFLREADTS_LOGGING_DEBUG`, `NFLREADTS_LOGGING_LEVEL`) are read automatically at startup. `.env` files in the working directory are not loaded automatically.

Transient HTTP status codes (`404`, `408`, `429`, `500`, `502`, `503`, `504`), timeouts, and network errors are retried up to `1 + retries` total attempts (default 3), honoring `Retry-After` up to 60 seconds. Failed downloads are never cached.

## Development

```bash
npm install
npm run validate
npm run build
node scripts/live-smoke.mjs
```

## License

MIT
