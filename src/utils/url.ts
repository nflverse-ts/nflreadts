import { getConfig } from '../config/manager.js';
import type { Season } from '../types/common.js';
import type { SummaryLevel } from '../types/player-stats.js';
import type { DataFileFormat } from '../types/utils.js';

export type DataFileType =
  | 'pbp'
  | 'stats_player'
  | 'stats_team'
  | 'rosters'
  | 'weekly_rosters'
  | 'schedules'
  | 'teams'
  | 'players'
  | 'pbp_participation'
  | 'depth_charts'
  | 'injuries'
  | 'draft_picks'
  | 'combine'
  | 'contracts'
  | 'nextgen_stats'
  | 'espn_data'
  | 'pfr_advstats'
  | 'snap_counts'
  | 'officials'
  | 'trades'
  | 'transactions'
  | 'ftn_charting';

export type FileFormat = DataFileFormat | 'csv.gz' | 'rds' | 'json';

export type NgsStatType = 'passing' | 'receiving' | 'rushing';
export type PfrStatType = 'pass' | 'rush' | 'rec' | 'def';
export type PfrSummaryLevel = 'week' | 'season';
export type EspnQbrSummaryType = 'season' | 'week';

export const DYNASTYPROCESS_BASE_URL = 'https://github.com/dynastyprocess/data/raw/master/files';
export const FFOPPORTUNITY_BASE_URL = 'https://github.com/ffverse/ffopportunity/releases/download';

export function buildNflverseUrl(
  dataType: DataFileType,
  fileName: string,
  format: FileFormat = 'parquet'
): string {
  const baseUrl = getConfig().dataSources.baseUrl.replace(/\/+$/, '');
  return `${baseUrl}/${dataType}/${fileName}.${format}`;
}

function statsLevelToken(summaryLevel: SummaryLevel): string {
  return summaryLevel === 'reg+post' ? 'regpost' : summaryLevel;
}

export function buildPbpUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('pbp', `play_by_play_${season}`, format);
}

export function buildPlayerStatsUrl(
  season: Season,
  summaryLevel: SummaryLevel = 'week',
  format: FileFormat = 'parquet'
): string {
  return buildNflverseUrl(
    'stats_player',
    `stats_player_${statsLevelToken(summaryLevel)}_${season}`,
    format
  );
}

export function buildTeamStatsUrl(
  season: Season,
  summaryLevel: SummaryLevel = 'week',
  format: FileFormat = 'parquet'
): string {
  return buildNflverseUrl(
    'stats_team',
    `stats_team_${statsLevelToken(summaryLevel)}_${season}`,
    format
  );
}

export function buildRosterUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('rosters', `roster_${season}`, format);
}

export function buildWeeklyRosterUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('weekly_rosters', `roster_weekly_${season}`, format);
}

export function buildScheduleUrl(format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('schedules', 'games', format);
}

export function buildTeamsUrl(format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('teams', 'teams_colors_logos', format);
}

export function buildPlayersUrl(format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('players', 'players', format);
}

export function buildParticipationUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('pbp_participation', `pbp_participation_${season}`, format);
}

export function buildDepthChartsUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('depth_charts', `depth_charts_${season}`, format);
}

export function buildInjuriesUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('injuries', `injuries_${season}`, format);
}

export function buildDraftPicksUrl(format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('draft_picks', 'draft_picks', format);
}

export function buildCombineUrl(format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('combine', 'combine', format);
}

export function buildContractsUrl(format: FileFormat = 'parquet'): string {
  const effectiveFormat = format === 'csv' ? 'csv.gz' : format;
  return buildNflverseUrl('contracts', 'historical_contracts', effectiveFormat);
}

export function buildOfficialsUrl(format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('officials', 'officials', format);
}

export function buildTradesUrl(format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('trades', 'trades', format);
}

export function buildTransactionsUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('transactions', `transactions_${season}`, format);
}

export function buildEspnQbrUrl(
  summaryType: EspnQbrSummaryType = 'season',
  format: FileFormat = 'parquet'
): string {
  return buildNflverseUrl('espn_data', `qbr_${summaryType}_level`, format);
}

export function buildFtnChartingUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('ftn_charting', `ftn_charting_${season}`, format);
}

export function buildNextGenStatsUrl(
  statType: NgsStatType,
  format: FileFormat = 'parquet'
): string {
  const effectiveFormat = format === 'csv' ? 'csv.gz' : format;
  return buildNflverseUrl('nextgen_stats', `ngs_${statType}`, effectiveFormat);
}

export function buildPfrAdvstatsUrl(
  statType: PfrStatType,
  summaryLevel: PfrSummaryLevel,
  season?: Season,
  format: FileFormat = 'parquet'
): string {
  if (summaryLevel === 'week') {
    if (season === undefined) {
      throw new Error('season is required for week-level PFR advanced stats');
    }
    return buildNflverseUrl('pfr_advstats', `advstats_week_${statType}_${season}`, format);
  }
  return buildNflverseUrl('pfr_advstats', `advstats_season_${statType}`, format);
}

export function buildSnapCountsUrl(season: Season, format: FileFormat = 'parquet'): string {
  return buildNflverseUrl('snap_counts', `snap_counts_${season}`, format);
}
