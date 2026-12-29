import type { Season } from '../types/common.js';
import { MIN_OFFICIALS_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadOfficialsOptions, OfficialRecord } from '../types/officials.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildOfficialsUrl } from '../utils/url.js';
import { loadFiltered } from './internal.js';

export async function loadOfficials(
  seasons?: Season | Season[] | true,
  options: LoadOfficialsOptions = {}
): Promise<Result<OfficialRecord[], NflReadError>> {
  const current = getCurrentSeason();
  return loadFiltered<OfficialRecord>({
    seasons,
    defaultAll: true,
    defaultSeason: current,
    minSeason: MIN_OFFICIALS_SEASON,
    maxSeason: current,
    url: (format) => buildOfficialsUrl(format),
    options,
  });
}
