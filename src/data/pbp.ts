import type { Season } from '../types/common.js';
import { MIN_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadPbpOptions, PlayByPlayRecord } from '../types/pbp.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildPbpUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadPbp(
  seasons?: Season | Season[] | true,
  options: LoadPbpOptions = {}
): Promise<Result<PlayByPlayRecord[], NflReadError>> {
  const current = getCurrentSeason();
  return loadPerSeason<PlayByPlayRecord>({
    seasons,
    minSeason: MIN_SEASON,
    maxSeason: current,
    url: (season, format) => buildPbpUrl(season, format),
    options,
  });
}
