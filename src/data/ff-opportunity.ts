import type { Season } from '../types/common.js';
import { MIN_FF_OPPORTUNITY_SEASON } from '../types/constants.js';
import { Err, type NflReadError, type Result, toNflReadError } from '../types/error.js';
import type {
  FfOpportunityModelVersion,
  FfOpportunityRecord,
  FfOpportunityStatType,
  LoadFfOpportunityOptions,
} from '../types/ff-opportunity.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { FFOPPORTUNITY_BASE_URL } from '../utils/url.js';
import { assertOneOf } from '../validation/index.js';
import { loadPerSeason } from './internal.js';

const STAT_TYPES: readonly FfOpportunityStatType[] = ['weekly', 'pbp_pass', 'pbp_rush'];
const MODEL_VERSIONS: readonly FfOpportunityModelVersion[] = ['latest', 'v1.0.0'];

export async function loadFfOpportunity(
  seasons?: Season | Season[] | true,
  options: LoadFfOpportunityOptions = {}
): Promise<Result<FfOpportunityRecord[], NflReadError>> {
  const { statType = 'weekly', modelVersion = 'latest', ...loadOptions } = options;
  try {
    assertOneOf(statType, STAT_TYPES, 'statType');
    assertOneOf(modelVersion, MODEL_VERSIONS, 'modelVersion');
  } catch (error) {
    return Err(toNflReadError(error));
  }

  const current = getCurrentSeason();
  return loadPerSeason<FfOpportunityRecord>({
    seasons,
    minSeason: MIN_FF_OPPORTUNITY_SEASON,
    maxSeason: current,
    defaultFormat: 'parquet',
    url: (season, format) =>
      `${FFOPPORTUNITY_BASE_URL}/${modelVersion}-data/ep_${statType}_${season}.${format}`,
    options: loadOptions,
  });
}
