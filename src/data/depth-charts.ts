import type { Season } from '../types/common.js';
import { MIN_DEPTH_CHART_SEASON } from '../types/constants.js';
import type { DepthChartRecord, LoadDepthChartsOptions } from '../types/depth-chart.js';
import type { NflReadError, Result } from '../types/error.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildDepthChartsUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadDepthCharts(
  seasons?: Season | Season[] | true,
  options: LoadDepthChartsOptions = {}
): Promise<Result<DepthChartRecord[], NflReadError>> {
  const rosterSeason = getCurrentSeason({ roster: true });
  return loadPerSeason<DepthChartRecord>({
    seasons,
    minSeason: MIN_DEPTH_CHART_SEASON,
    maxSeason: rosterSeason,
    url: (season, format) => buildDepthChartsUrl(season, format),
    options,
  });
}
