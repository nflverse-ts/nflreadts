import type { Season } from '../types/common.js';
import type { DraftPickRecord, LoadDraftPicksOptions } from '../types/draft-picks.js';
import type { NflReadError, Result } from '../types/error.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildDraftPicksUrl } from '../utils/url.js';
import { loadFiltered } from './internal.js';

export async function loadDraftPicks(
  seasons?: Season | Season[] | true,
  options: LoadDraftPicksOptions = {}
): Promise<Result<DraftPickRecord[], NflReadError>> {
  return loadFiltered<DraftPickRecord>({
    seasons,
    defaultAll: true,
    defaultSeason: getCurrentSeason(),
    url: (format) => buildDraftPicksUrl(format),
    options,
  });
}
