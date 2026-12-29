import type { NflReadError, Result } from '../types/error.js';
import type { FfPlayeridsRecord } from '../types/ff-playerids.js';
import type { LoadOptions } from '../types/utils.js';
import { DYNASTYPROCESS_BASE_URL } from '../utils/url.js';
import { loadSnapshot } from './internal.js';

export async function loadFfPlayerids(
  options: Omit<LoadOptions<FfPlayeridsRecord>, 'format'> = {}
): Promise<Result<FfPlayeridsRecord[], NflReadError>> {
  return loadSnapshot<FfPlayeridsRecord>({
    defaultFormat: 'csv',
    url: () => `${DYNASTYPROCESS_BASE_URL}/db_playerids.csv`,
    options,
  });
}
