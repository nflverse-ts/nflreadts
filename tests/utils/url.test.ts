import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ConfigManager, configure } from '../../src/config/manager.js';
import {
  buildCombineUrl,
  buildContractsUrl,
  buildDepthChartsUrl,
  buildDraftPicksUrl,
  buildEspnQbrUrl,
  buildFtnChartingUrl,
  buildInjuriesUrl,
  buildNextGenStatsUrl,
  buildNflverseUrl,
  buildOfficialsUrl,
  buildParticipationUrl,
  buildPbpUrl,
  buildPfrAdvstatsUrl,
  buildPlayerStatsUrl,
  buildPlayersUrl,
  buildRosterUrl,
  buildScheduleUrl,
  buildSnapCountsUrl,
  buildTeamStatsUrl,
  buildTeamsUrl,
  buildTradesUrl,
  buildTransactionsUrl,
  buildWeeklyRosterUrl,
} from '../../src/utils/url.js';

describe('URL builders', () => {
  beforeEach(() => {
    ConfigManager.reset();
    configure({ dataSources: { baseUrl: 'https://example.com/releases/' } });
  });

  afterEach(() => {
    ConfigManager.reset();
  });

  it('builds canonical nflverse release URLs without double slashes', () => {
    expect(buildNflverseUrl('pbp', 'play_by_play_2025')).toBe(
      'https://example.com/releases/pbp/play_by_play_2025.parquet'
    );
    expect(buildPbpUrl(2025)).toBe('https://example.com/releases/pbp/play_by_play_2025.parquet');
    expect(buildPlayerStatsUrl(2025, 'reg+post')).toBe(
      'https://example.com/releases/stats_player/stats_player_regpost_2025.parquet'
    );
    expect(buildTeamStatsUrl(2025, 'week')).toBe(
      'https://example.com/releases/stats_team/stats_team_week_2025.parquet'
    );
    expect(buildRosterUrl(2025)).toBe('https://example.com/releases/rosters/roster_2025.parquet');
    expect(buildWeeklyRosterUrl(2025)).toBe(
      'https://example.com/releases/weekly_rosters/roster_weekly_2025.parquet'
    );
    expect(buildScheduleUrl()).toBe('https://example.com/releases/schedules/games.parquet');
    expect(buildTeamsUrl()).toBe('https://example.com/releases/teams/teams_colors_logos.parquet');
    expect(buildPlayersUrl()).toBe('https://example.com/releases/players/players.parquet');
    expect(buildParticipationUrl(2024)).toBe(
      'https://example.com/releases/pbp_participation/pbp_participation_2024.parquet'
    );
    expect(buildDepthChartsUrl(2025)).toBe(
      'https://example.com/releases/depth_charts/depth_charts_2025.parquet'
    );
    expect(buildInjuriesUrl(2025)).toBe(
      'https://example.com/releases/injuries/injuries_2025.parquet'
    );
    expect(buildDraftPicksUrl()).toBe(
      'https://example.com/releases/draft_picks/draft_picks.parquet'
    );
    expect(buildCombineUrl()).toBe('https://example.com/releases/combine/combine.parquet');
    expect(buildContractsUrl('parquet')).toBe(
      'https://example.com/releases/contracts/historical_contracts.parquet'
    );
    expect(buildContractsUrl('csv')).toBe(
      'https://example.com/releases/contracts/historical_contracts.csv.gz'
    );
    expect(buildOfficialsUrl()).toBe('https://example.com/releases/officials/officials.parquet');
    expect(buildTradesUrl()).toBe('https://example.com/releases/trades/trades.parquet');
    expect(buildTransactionsUrl(2025)).toBe(
      'https://example.com/releases/transactions/transactions_2025.parquet'
    );
    expect(buildEspnQbrUrl('season')).toBe(
      'https://example.com/releases/espn_data/qbr_season_level.parquet'
    );
    expect(buildEspnQbrUrl('week')).toBe(
      'https://example.com/releases/espn_data/qbr_week_level.parquet'
    );
    expect(buildFtnChartingUrl(2025)).toBe(
      'https://example.com/releases/ftn_charting/ftn_charting_2025.parquet'
    );
    expect(buildNextGenStatsUrl('passing', 'parquet')).toBe(
      'https://example.com/releases/nextgen_stats/ngs_passing.parquet'
    );
    expect(buildNextGenStatsUrl('passing', 'csv')).toBe(
      'https://example.com/releases/nextgen_stats/ngs_passing.csv.gz'
    );
    expect(buildSnapCountsUrl(2025)).toBe(
      'https://example.com/releases/snap_counts/snap_counts_2025.parquet'
    );
    expect(buildPfrAdvstatsUrl('pass', 'week', 2025)).toBe(
      'https://example.com/releases/pfr_advstats/advstats_week_pass_2025.parquet'
    );
    expect(buildPfrAdvstatsUrl('def', 'season')).toBe(
      'https://example.com/releases/pfr_advstats/advstats_season_def.parquet'
    );
    expect(() => buildPfrAdvstatsUrl('pass', 'week')).toThrow(/season is required/);
  });
});
