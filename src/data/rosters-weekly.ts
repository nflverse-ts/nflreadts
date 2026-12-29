import type { Season } from '../types/common.js';
import { MIN_WEEKLY_ROSTER_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadRostersWeeklyOptions, WeeklyRosterRecord } from '../types/rosters-weekly.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildWeeklyRosterUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadRostersWeekly(
  seasons?: Season | Season[] | true,
  options: LoadRostersWeeklyOptions = {}
): Promise<Result<WeeklyRosterRecord[], NflReadError>> {
  const rosterSeason = getCurrentSeason({ roster: true });
  return loadPerSeason<WeeklyRosterRecord>({
    seasons,
    minSeason: MIN_WEEKLY_ROSTER_SEASON,
    maxSeason: rosterSeason,
    url: (season, format) => buildWeeklyRosterUrl(season, format),
    options,
  });
}
