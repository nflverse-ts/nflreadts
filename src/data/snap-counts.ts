import type { Season } from '../types/common.js';
import { MIN_SNAP_COUNT_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadSnapCountsOptions, SnapCountRecord } from '../types/snap-counts.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildSnapCountsUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadSnapCounts(
  seasons?: Season | Season[] | true,
  options: LoadSnapCountsOptions = {}
): Promise<Result<SnapCountRecord[], NflReadError>> {
  const current = getCurrentSeason();
  return loadPerSeason<SnapCountRecord>({
    seasons,
    minSeason: MIN_SNAP_COUNT_SEASON,
    maxSeason: current,
    url: (season, format) => buildSnapCountsUrl(season, format),
    options,
  });
}
