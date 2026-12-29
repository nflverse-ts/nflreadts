import type { GameId, Season, TeamAbbr, Week } from './common.js';
import type { PfrStatType, PfrSummaryLevel } from '../utils/url.js';
import type { LoadOptions } from './utils.js';

export interface PfrAdvstatsRecord {
  season: Season;
  game_id?: GameId | null;
  pfr_game_id?: string | null;
  week?: Week | null;
  game_type?: string | null;
  team?: TeamAbbr | null;
  opponent?: TeamAbbr | null;
  pfr_player_name?: string | null;
  pfr_player_id?: string | null;
  player?: string | null;
  pfr_id?: string | null;
  tm?: TeamAbbr | null;
  age?: number | null;
  pos?: string | null;
  g?: number | null;
  gs?: number | null;
  [key: string]: string | number | boolean | null | undefined;
}

export interface LoadPfrAdvstatsOptions extends LoadOptions<PfrAdvstatsRecord> {
  statType?: PfrStatType;
  summaryLevel?: PfrSummaryLevel;
}
