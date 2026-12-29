import type { CombineRecord, LoadCombineOptions } from '../types/combine.js';
import type { Season } from '../types/common.js';
import type { NflReadError, Result } from '../types/error.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildCombineUrl } from '../utils/url.js';
import { loadFiltered } from './internal.js';

export async function loadCombine(
  seasons?: Season | Season[] | true,
  options: LoadCombineOptions = {}
): Promise<Result<CombineRecord[], NflReadError>> {
  return loadFiltered<CombineRecord>({
    seasons,
    defaultAll: true,
    defaultSeason: getCurrentSeason(),
    url: (format) => buildCombineUrl(format),
    options,
  });
}
