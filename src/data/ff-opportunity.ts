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
const NUMERIC_STRING_COLUMNS = [
  'season',
  'complete_pass',
  'pass_touchdown',
  'rush_touchdown',
  'first_down',
  'interception',
  'qb_hit',
  'qtr',
  'down',
  'goal_to_go',
  'shotgun',
  'no_huddle',
  'qb_dropback',
  'qb_scramble',
] as const;

function coerceNumericStrings(rows: FfOpportunityRecord[]): FfOpportunityRecord[] {
  const first = rows[0];
  if (!first) return rows;
  const cols = NUMERIC_STRING_COLUMNS.filter((c) => c in first);
  if (cols.length === 0) return rows;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    for (let j = 0; j < cols.length; j++) {
      const col = cols[j]!;
      const val = row[col];
      if (typeof val === 'string' && val.length > 0) {
        const num = Number(val);
        if (Number.isFinite(num)) {
          row[col] = num;
        }
      }
    }
  }
  return rows;
}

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
    transform: coerceNumericStrings,
  });
}
