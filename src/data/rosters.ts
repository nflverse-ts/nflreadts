import type { Season } from '../types/common.js';
import { MIN_ROSTER_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadRostersOptions, RosterRecord } from '../types/roster.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildRosterUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadRosters(
  seasons?: Season | Season[] | true,
  options: LoadRostersOptions = {}
): Promise<Result<RosterRecord[], NflReadError>> {
  const rosterSeason = getCurrentSeason({ roster: true });
  return loadPerSeason<RosterRecord>({
    seasons,
    minSeason: MIN_ROSTER_SEASON,
    maxSeason: rosterSeason,
    url: (season, format) => buildRosterUrl(season, format),
    options,
  });
}
