import type { GameId, TeamAbbr } from './common.js';
import type { LoadOptions } from './utils.js';

export interface ParticipationRecord {
  nflverse_game_id: GameId;
  old_game_id?: string | null;
  play_id: number;
  possession_team: TeamAbbr | null;
  offense_formation: string | null;
  offense_personnel: string | null;
  defenders_in_box: number | null;
  defense_personnel: string | null;
  number_of_pass_rushers: number | null;
  players_on_play: string | null;
  offense_players: string | null;
  defense_players: string | null;
  n_offense: number | null;
  n_defense: number | null;
  ngs_air_yards: number | null;
  time_to_throw: number | null;
  was_pressure: boolean | null;
  route: string | null;
  defense_man_zone_type: 'Man' | 'Zone' | (string & {}) | null;
  defense_coverage_type: string | null;
  offense_names?: string | null;
  defense_names?: string | null;
  offense_positions?: string | null;
  defense_positions?: string | null;
  offense_numbers?: string | null;
  defense_numbers?: string | null;
  [key: string]: string | number | boolean | Date | null | undefined;
}

export type ParticipationData = ParticipationRecord[];

export interface LoadParticipationOptions extends LoadOptions<ParticipationRecord> {
  includePbp?: boolean;
}
