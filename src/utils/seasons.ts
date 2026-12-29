import type { Season } from '../types/common.js';
import type { NormalizeSeasonsOptions } from '../types/utils.js';
import { getCurrentSeason } from './datetime.js';

export function normalizeSeasons(
  seasons?: Season | Season[] | true,
  options: NormalizeSeasonsOptions = {}
): Season[] {
  const currentSeason = getCurrentSeason();
  const { minSeason = 1999, maxSeason = currentSeason, defaultSeason = currentSeason } = options;

  if (seasons === undefined) {
    return [defaultSeason];
  }

  if (seasons === true) {
    const count = Math.max(0, maxSeason - minSeason + 1);
    const all = new Array<Season>(count);
    for (let i = 0; i < count; i++) {
      all[i] = minSeason + i;
    }
    return all;
  }

  return Array.isArray(seasons) ? seasons : [seasons];
}
