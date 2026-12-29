import { Err, type NflReadError, type Result, toNflReadError } from '../types/error.js';
import type { FfRankingsRecord, FfRankingsType } from '../types/ff-rankings.js';
import type { DataFileFormat, LoadOptions } from '../types/utils.js';
import { DYNASTYPROCESS_BASE_URL } from '../utils/url.js';
import { assertOneOf } from '../validation/index.js';
import { loadSnapshot } from './internal.js';

const RANKING_TYPES: readonly FfRankingsType[] = ['draft', 'week', 'all'];

const RANKING_ASSETS: Record<FfRankingsType, { file: string; format: DataFileFormat }> = {
  draft: { file: 'db_fpecr_latest.csv', format: 'csv' },
  week: { file: 'fp_latest_weekly.csv', format: 'csv' },
  all: { file: 'db_fpecr.parquet', format: 'parquet' },
};

export async function loadFfRankings(
  type: FfRankingsType = 'draft',
  options: Omit<LoadOptions<FfRankingsRecord>, 'format'> = {}
): Promise<Result<FfRankingsRecord[], NflReadError>> {
  try {
    assertOneOf(type, RANKING_TYPES, 'type');
  } catch (error) {
    return Err(toNflReadError(error));
  }

  const asset = RANKING_ASSETS[type];
  return loadSnapshot<FfRankingsRecord>({
    defaultFormat: asset.format,
    url: () => `${DYNASTYPROCESS_BASE_URL}/${asset.file}`,
    options,
  });
}
