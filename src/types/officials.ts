import type { GameId, Season, Week } from './common.js';
import type { LoadOptions } from './utils.js';

export interface OfficialRecord {
  game_id: GameId;
  official_name: string;
  position: string | null;
  jersey_number: number | null;
  official_id: string | null;
  season: Season;
  season_type: string;
  week: Week;
  [key: string]: string | number | boolean | null | undefined;
}

export type LoadOfficialsOptions = LoadOptions<OfficialRecord>;
