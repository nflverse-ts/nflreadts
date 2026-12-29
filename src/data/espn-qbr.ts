import type { Season } from '../types/common.js';
import { MIN_ESPN_QBR_SEASON } from '../types/constants.js';
import { Err, type NflReadError, type Result, toNflReadError } from '../types/error.js';
import type { EspnQbrRecord, LoadEspnQbrOptions } from '../types/espn-qbr.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildEspnQbrUrl, type EspnQbrSummaryType } from '../utils/url.js';
import { assertOneOf } from '../validation/index.js';
import { loadFiltered } from './internal.js';

const QBR_SUMMARY_TYPES: readonly EspnQbrSummaryType[] = ['season', 'week'];

export async function loadEspnQbr(
  seasons?: Season | Season[] | true,
  options: LoadEspnQbrOptions = {}
): Promise<Result<EspnQbrRecord[], NflReadError>> {
  const { summaryType = 'season', ...loadOptions } = options;
  try {
    assertOneOf(summaryType, QBR_SUMMARY_TYPES, 'summaryType');
  } catch (error) {
    return Err(toNflReadError(error));
  }

  const current = getCurrentSeason();
  return loadFiltered<EspnQbrRecord>({
    seasons,
    defaultAll: false,
    defaultSeason: current,
    minSeason: MIN_ESPN_QBR_SEASON,
    maxSeason: current,
    url: (format) => buildEspnQbrUrl(summaryType, format),
    options: loadOptions,
  });
}
