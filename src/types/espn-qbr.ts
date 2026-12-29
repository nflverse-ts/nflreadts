import type { GameId, PlayerId, Season, TeamAbbr, Week } from './common.js';
import type { EspnQbrSummaryType } from '../utils/url.js';
import type { LoadOptions } from './utils.js';

export type QbrSeasonType = 'Regular' | 'Playoffs' | (string & {});

export interface EspnQbrSeasonRecord {
  season: Season;
  season_type: QbrSeasonType;
  game_week: string;
  team_abb: TeamAbbr;
  player_id: string;
  gsis_id: PlayerId | null;
  name_short: string | null;
  rank: number | null;
  qbr_total: number | null;
  pts_added: number | null;
  qb_plays: number | null;
  epa_total: number | null;
  pass: number | null;
  run: number | null;
  exp_sack: number | null;
  penalty: number | null;
  qbr_raw: number | null;
  sack: number | null;
  name_first: string | null;
  name_last: string | null;
  name_display: string | null;
  headshot_href: string | null;
  team: string | null;
  qualified: boolean | null;
  [key: string]: string | number | boolean | null | undefined;
}

export interface EspnQbrWeekRecord extends Omit<EspnQbrSeasonRecord, 'game_week'> {
  game_id: string;
  nflverse_game_id: GameId | null;
  game_week: Week;
  week_text: string | null;
  opp_id: string | null;
  opp_abb: TeamAbbr | null;
  opp_team: string | null;
  opp_name: string | null;
  week_num: Week | null;
}

export type EspnQbrRecord = EspnQbrSeasonRecord | EspnQbrWeekRecord;

export interface LoadEspnQbrOptions extends LoadOptions<EspnQbrRecord> {
  summaryType?: EspnQbrSummaryType;
}
