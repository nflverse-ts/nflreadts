import type { Season } from '../types/common.js';
import { MIN_INJURY_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { InjuryRecord, LoadInjuriesOptions } from '../types/injuries.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildInjuriesUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadInjuries(
  seasons?: Season | Season[] | true,
  options: LoadInjuriesOptions = {}
): Promise<Result<InjuryRecord[], NflReadError>> {
  const current = getCurrentSeason();
  const rosterSeason = getCurrentSeason({ roster: true });
  return loadPerSeason<InjuryRecord>({
    seasons,
    minSeason: MIN_INJURY_SEASON,
    maxSeason: rosterSeason,
    defaultSeason: current,
    allMaxSeason: current,
    url: (season, format) => buildInjuriesUrl(season, format),
    options,
  });
}
