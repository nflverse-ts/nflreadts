import type { Season } from '../types/common.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadTradesOptions, TradeRecord } from '../types/trades.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildTradesUrl } from '../utils/url.js';
import { loadFiltered } from './internal.js';

export async function loadTrades(
  seasons?: Season | Season[] | true,
  options: LoadTradesOptions = {}
): Promise<Result<TradeRecord[], NflReadError>> {
  return loadFiltered<TradeRecord>({
    seasons,
    defaultAll: true,
    defaultSeason: getCurrentSeason(),
    url: (format) => buildTradesUrl(format),
    options,
  });
}
