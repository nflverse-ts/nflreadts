import type { Season } from '../types/common.js';
import { MIN_SEASON } from '../types/constants.js';
import { Err, type NflReadError, type Result, toNflReadError } from '../types/error.js';
import type { SummaryLevel } from '../types/player-stats.js';
import type { LoadTeamStatsOptions, TeamStatsRecord } from '../types/team-stats.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildTeamStatsUrl } from '../utils/url.js';
import { assertOneOf } from '../validation/index.js';
import { loadPerSeason } from './internal.js';

const SUMMARY_LEVELS: readonly SummaryLevel[] = ['week', 'reg', 'post', 'reg+post'];

export async function loadTeamStats(
  seasons?: Season | Season[] | true,
  options: LoadTeamStatsOptions = {}
): Promise<Result<TeamStatsRecord[], NflReadError>> {
  const { summaryLevel = 'week', ...loadOptions } = options;
  try {
    assertOneOf(summaryLevel, SUMMARY_LEVELS, 'summaryLevel');
  } catch (error) {
    return Err(toNflReadError(error));
  }

  const current = getCurrentSeason();
  return loadPerSeason<TeamStatsRecord>({
    seasons,
    minSeason: MIN_SEASON,
    maxSeason: current,
    url: (season, format) => buildTeamStatsUrl(season, summaryLevel, format),
    options: loadOptions,
  });
}
