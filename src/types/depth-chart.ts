import type { GameType, PlayerId, Season, TeamAbbr, Week } from './common.js';
import type { LoadOptions } from './utils.js';

export interface DepthChartDatedRecord {
  dt: Date | string;
  team: TeamAbbr;
  player_name: string;
  espn_id: string | number | null;
  gsis_id: PlayerId | null;
  pos_grp_id: string | number;
  pos_grp: string;
  pos_id: string | number;
  pos_name: string;
  pos_abb: string;
  pos_slot: number;
  pos_rank: number;
}

export interface DepthChartWeeklyRecord {
  season: Season;
  club_code: TeamAbbr;
  week: Week;
  game_type: GameType | (string & {});
  depth_team: string | number;
  last_name: string;
  first_name: string;
  football_name: string | null;
  formation: string;
  gsis_id: PlayerId | null;
  jersey_number: string | number | null;
  position: string;
  elias_id: string | null;
  depth_position: string;
  full_name: string;
}

export type DepthChartRecord = DepthChartDatedRecord | DepthChartWeeklyRecord;

export type LoadDepthChartsOptions = LoadOptions<DepthChartRecord>;
