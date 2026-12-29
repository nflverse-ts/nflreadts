import type { Season } from '../types/common.js';
import { MIN_PFR_ADVSTATS_SEASON } from '../types/constants.js';
import { Err, type NflReadError, type Result, toNflReadError } from '../types/error.js';
import type { LoadPfrAdvstatsOptions, PfrAdvstatsRecord } from '../types/pfr-advstats.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildPfrAdvstatsUrl, type PfrStatType, type PfrSummaryLevel } from '../utils/url.js';
import { assertOneOf } from '../validation/index.js';
import { loadFiltered, loadPerSeason } from './internal.js';

const PFR_STAT_TYPES: readonly PfrStatType[] = ['pass', 'rush', 'rec', 'def'];
const PFR_SUMMARY_LEVELS: readonly PfrSummaryLevel[] = ['week', 'season'];

export async function loadPfrAdvstats(
  seasons?: Season | Season[] | true,
  options: LoadPfrAdvstatsOptions = {}
): Promise<Result<PfrAdvstatsRecord[], NflReadError>> {
  const { statType = 'pass', summaryLevel = 'week', ...loadOptions } = options;
  try {
    assertOneOf(statType, PFR_STAT_TYPES, 'statType');
    assertOneOf(summaryLevel, PFR_SUMMARY_LEVELS, 'summaryLevel');
  } catch (error) {
    return Err(toNflReadError(error));
  }

  const current = getCurrentSeason();
  if (summaryLevel === 'season') {
    return loadFiltered<PfrAdvstatsRecord>({
      seasons,
      defaultAll: false,
      defaultSeason: current,
      minSeason: MIN_PFR_ADVSTATS_SEASON,
      maxSeason: current,
      url: (format) => buildPfrAdvstatsUrl(statType, 'season', undefined, format),
      options: loadOptions,
    });
  }

  return loadPerSeason<PfrAdvstatsRecord>({
    seasons,
    minSeason: MIN_PFR_ADVSTATS_SEASON,
    maxSeason: current,
    url: (season, format) => buildPfrAdvstatsUrl(statType, 'week', season, format),
    options: loadOptions,
  });
}
