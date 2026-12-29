import type { Season } from '../types/common.js';
import { MIN_FTN_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { FtnChartingRecord, LoadFtnChartingOptions } from '../types/ftn-charting.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildFtnChartingUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadFtnCharting(
  seasons?: Season | Season[] | true,
  options: LoadFtnChartingOptions = {}
): Promise<Result<FtnChartingRecord[], NflReadError>> {
  const current = getCurrentSeason();
  return loadPerSeason<FtnChartingRecord>({
    seasons,
    minSeason: MIN_FTN_SEASON,
    maxSeason: current,
    url: (season, format) => buildFtnChartingUrl(season, format),
    options,
  });
}
