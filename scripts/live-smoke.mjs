/**
 * Live smoke test: runs every loader and core parity feature against real nflverse
 * (and companion) release assets, asserting row counts, runtime types, and metadata.
 *
 * Usage: npm run build && node scripts/live-smoke.mjs
 */

import {
  clearCache,
  getCurrentSeason,
  getCurrentWeek,
  getMetadata,
  loadCombine,
  loadContracts,
  loadDepthCharts,
  loadDraftPicks,
  loadEspnQbr,
  loadFfOpportunity,
  loadFfPlayerids,
  loadFfRankings,
  loadFtnCharting,
  loadInjuries,
  loadNextgenStats,
  loadOfficials,
  loadParticipation,
  loadPbp,
  loadPfrAdvstats,
  loadPlayerStats,
  loadPlayers,
  loadRosters,
  loadRostersWeekly,
  loadSchedules,
  loadSnapCounts,
  loadTeamStats,
  loadTeams,
  loadTrades,
  loadTransactions,
} from '../dist/index.js';

const SEASON = getCurrentSeason() - 1;

const checks = [
  [
    `loadPbp(${SEASON}, parquet)`,
    () => loadPbp(SEASON),
    (rows) => {
      if (typeof rows[0]?.play_id !== 'number') throw new Error('expected numeric play_id');
      if (Object.getPrototypeOf(rows[0]) !== Object.prototype) throw new Error('not plain object');
    },
  ],
  [
    `loadPbp(${SEASON}, 5 cols)`,
    () => loadPbp(SEASON, { columns: ['play_id', 'game_id', 'posteam', 'epa', 'play_type'] }),
    (rows) => {
      const keys = Object.keys(rows[0] ?? {});
      if (keys.length !== 5) throw new Error(`expected 5 cols, got ${keys.length}`);
    },
  ],
  [`loadPlayerStats(${SEASON}, week)`, () => loadPlayerStats(SEASON)],
  [
    `loadPlayerStats(${SEASON}, reg+post)`,
    () => loadPlayerStats(SEASON, { summaryLevel: 'reg+post' }),
  ],
  [`loadTeamStats(${SEASON})`, () => loadTeamStats(SEASON)],
  [
    `loadSchedules(${SEASON})`,
    () => loadSchedules(SEASON),
    (rows) => {
      const meta = getMetadata(rows);
      if (!meta?.nflverseType) throw new Error('missing nflverseType metadata');
      for (const r of rows) {
        if (
          r.roof !== null &&
          !['closed', 'dome', 'outdoors', 'open', 'retractable'].includes(r.roof)
        ) {
          throw new Error(`unexpected roof value: ${String(r.roof)}`);
        }
      }
    },
  ],
  [
    'loadTeams()',
    () => loadTeams(),
    (rows) => {
      if (rows.length !== 32) throw new Error(`expected 32 current teams, got ${rows.length}`);
    },
  ],
  ['loadPlayers()', () => loadPlayers()],
  [`loadRosters(${SEASON})`, () => loadRosters(SEASON)],
  [`loadRostersWeekly(${SEASON})`, () => loadRostersWeekly(SEASON)],
  [`loadDepthCharts(${SEASON})`, () => loadDepthCharts(SEASON)],
  [`loadParticipation(${Math.min(SEASON, 2024)})`, () => loadParticipation(Math.min(SEASON, 2024))],
  [
    `loadParticipation(${Math.min(SEASON, 2024)}, includePbp)`,
    () => loadParticipation(Math.min(SEASON, 2024), { includePbp: true }),
    (rows) => {
      const meta = getMetadata(rows);
      if (meta?.nflverseType !== 'play-by-play participation') {
        throw new Error(`unexpected metadata: ${JSON.stringify(meta)}`);
      }
      if (!('epa' in rows[0]) || !('offense_players' in rows[0])) {
        throw new Error('joined row missing expected PBP or participation columns');
      }
    },
  ],
  [`loadInjuries(${SEASON})`, () => loadInjuries(SEASON)],
  [`loadSnapCounts(${SEASON})`, () => loadSnapCounts(SEASON)],
  [`loadFtnCharting(${SEASON})`, () => loadFtnCharting(SEASON)],
  [`loadDraftPicks(${SEASON})`, () => loadDraftPicks(SEASON)],
  [`loadCombine(${SEASON})`, () => loadCombine(SEASON)],
  [
    'loadContracts()',
    () => loadContracts(),
    (rows) => {
      if (!Array.isArray(rows[0]?.season_history)) {
        throw new Error('expected season_history array on contract row');
      }
    },
  ],
  [
    'loadContracts(csv.gz)',
    () => loadContracts({ format: 'csv' }),
  ],
  [
    `loadOfficials(${SEASON})`,
    () => loadOfficials(SEASON),
    (rows) => {
      if (typeof rows[0]?.game_id !== 'string' || typeof rows[0]?.official_id !== 'string') {
        throw new Error('expected string game_id and official_id');
      }
    },
  ],
  [`loadOfficials(2001)`, () => loadOfficials(2001)],
  [`loadTrades(${SEASON})`, () => loadTrades(SEASON)],
  [
    `loadTransactions(${SEASON})`,
    () => loadTransactions(SEASON),
    (rows) => {
      if (typeof rows[0]?.transaction_type !== 'string') {
        throw new Error('expected string transaction_type');
      }
    },
  ],
  [
    `loadEspnQbr(${SEASON}, season)`,
    () => loadEspnQbr(SEASON, { summaryType: 'season' }),
    (rows) => {
      if (typeof rows[0]?.qbr_total !== 'number') throw new Error('expected numeric qbr_total');
    },
  ],
  [
    `loadEspnQbr(${SEASON}, week)`,
    () => loadEspnQbr(SEASON, { summaryType: 'week' }),
    (rows) => {
      if (typeof rows[0]?.nflverse_game_id !== 'string') {
        throw new Error('expected string nflverse_game_id on weekly QBR');
      }
    },
  ],
  [`loadNextgenStats(${SEASON})`, () => loadNextgenStats(SEASON)],
  [
    `loadPfrAdvstats(${SEASON}, pass/week)`,
    () => loadPfrAdvstats(SEASON, { statType: 'pass', summaryLevel: 'week' }),
  ],
  [
    `loadPfrAdvstats(${SEASON}, def/season)`,
    () => loadPfrAdvstats(SEASON, { statType: 'def', summaryLevel: 'season' }),
  ],
  [
    'loadFfPlayerids()',
    () => loadFfPlayerids(),
    (rows) => {
      const hasLiteralNA = rows.slice(0, 200).some((r) => Object.values(r).includes('NA'));
      if (hasLiteralNA) throw new Error('CSV NA string was not converted to null');
    },
  ],
  ["loadFfRankings('draft')", () => loadFfRankings('draft')],
  [
    `loadFfOpportunity(${SEASON})`,
    () => loadFfOpportunity(SEASON),
    (rows) => {
      if (typeof rows[0]?.season !== 'number') {
        throw new Error(`expected numeric season, got ${typeof rows[0]?.season}`);
      }
    },
  ],
  [
    `loadFfOpportunity(${SEASON}, pbp_pass)`,
    () => loadFfOpportunity(SEASON, { statType: 'pbp_pass' }),
    (rows) => {
      const sample = rows.find((r) => r.down !== null && r.qtr !== null);
      if (!sample || typeof sample.down !== 'number' || typeof sample.qtr !== 'number') {
        throw new Error('expected numeric down and qtr on ff_opportunity pbp_pass');
      }
    },
  ],
];

let failures = 0;

for (const [name, fn, assertFn] of checks) {
  const start = Date.now();
  try {
    const result = await fn();
    const secs = ((Date.now() - start) / 1000).toFixed(2);
    if (result.ok && result.value.length > 0) {
      if (assertFn) assertFn(result.value);
      console.log(`PASS ${name} -> ${result.value.length} rows (${secs}s)`);
    } else if (result.ok) {
      failures++;
      console.log(`FAIL ${name} -> 0 rows returned (${secs}s)`);
    } else {
      failures++;
      console.log(
        `FAIL ${name} -> ${result.error?.name}: ${String(result.error?.message).slice(0, 160)}`
      );
    }
  } catch (err) {
    failures++;
    console.log(`FAIL ${name} -> threw: ${String(err).slice(0, 160)}`);
  }
}

try {
  const week = await getCurrentWeek();
  if (typeof week !== 'number' || week < 1 || week > 22) {
    throw new Error(`unexpected week: ${String(week)}`);
  }
  console.log(`PASS getCurrentWeek() -> week ${week}`);
} catch (err) {
  failures++;
  console.log(`FAIL getCurrentWeek() -> ${String(err)}`);
}

await clearCache();
const total = checks.length + 1;
console.log(`\n${total - failures}/${total} live checks passed`);
if (failures > 0) process.exit(1);
