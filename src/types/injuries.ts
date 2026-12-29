import type { GameType, PlayerId, Season, TeamAbbr, Week } from './common.js';
import type { LoadOptions } from './utils.js';

export interface InjuryRecord {
  season: Season;
  season_type?: string | null;
  game_type: GameType | (string & {}) | null;
  team: TeamAbbr;
  week: Week;
  gsis_id: PlayerId | null;
  position: string | null;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  report_primary_injury: string | null;
  report_secondary_injury: string | null;
  report_status: string | null;
  practice_primary_injury: string | null;
  practice_secondary_injury: string | null;
  practice_status: string | null;
  date_modified?: Date | string | null;
  [key: string]: string | number | boolean | Date | null | undefined;
}

export type InjuryData = InjuryRecord[];

export type LoadInjuriesOptions = LoadOptions<InjuryRecord>;
