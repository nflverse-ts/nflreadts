import type { Season } from '../types/common.js';
import { MIN_NEXTGEN_SEASON } from '../types/constants.js';
import { Err, type NflReadError, type Result, toNflReadError } from '../types/error.js';
import type { LoadNextgenStatsOptions, NextgenStatsRecord } from '../types/nextgen-stats.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildNextGenStatsUrl, type NgsStatType } from '../utils/url.js';
import { assertOneOf } from '../validation/index.js';
import { loadFiltered } from './internal.js';

const NGS_STAT_TYPES: readonly NgsStatType[] = ['passing', 'receiving', 'rushing'];

export async function loadNextgenStats(
  seasons?: Season | Season[] | true,
  options: LoadNextgenStatsOptions = {}
): Promise<Result<NextgenStatsRecord[], NflReadError>> {
  const { statType = 'passing', ...loadOptions } = options;
  try {
    assertOneOf(statType, NGS_STAT_TYPES, 'statType');
  } catch (error) {
    return Err(toNflReadError(error));
  }

  const current = getCurrentSeason();
  return loadFiltered<NextgenStatsRecord>({
    seasons,
    defaultAll: true,
    defaultSeason: current,
    minSeason: MIN_NEXTGEN_SEASON,
    maxSeason: current,
    url: (format) => buildNextGenStatsUrl(statType, format),
    options: loadOptions,
  });
}
