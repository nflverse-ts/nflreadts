import type { PlayerId, Season, TeamAbbr } from './common.js';
import type { LoadOptions } from './utils.js';

export interface TransactionRecord {
  season: Season;
  date: Date | string | null;
  transaction_type: string | null;
  transaction_code: string | null;
  description: string | null;
  gsis_id: PlayerId | null;
  esb_id: string | null;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  from_team: TeamAbbr | null;
  to_team: TeamAbbr | null;
  [key: string]: string | number | boolean | Date | null | undefined;
}

export type LoadTransactionsOptions = LoadOptions<TransactionRecord>;
