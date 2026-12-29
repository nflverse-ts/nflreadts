import type { Season } from '../types/common.js';
import { MIN_TRANSACTIONS_SEASON } from '../types/constants.js';
import type { NflReadError, Result } from '../types/error.js';
import type { LoadTransactionsOptions, TransactionRecord } from '../types/transactions.js';
import { getCurrentSeason } from '../utils/datetime.js';
import { buildTransactionsUrl } from '../utils/url.js';
import { loadPerSeason } from './internal.js';

export async function loadTransactions(
  seasons?: Season | Season[] | true,
  options: LoadTransactionsOptions = {}
): Promise<Result<TransactionRecord[], NflReadError>> {
  const rosterSeason = getCurrentSeason({ roster: true });
  return loadPerSeason<TransactionRecord>({
    seasons,
    minSeason: MIN_TRANSACTIONS_SEASON,
    maxSeason: rosterSeason,
    url: (season, format) => buildTransactionsUrl(season, format),
    options,
  });
}
