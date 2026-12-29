import type { GameId, Season, TeamAbbr, Week } from './common.js';
import type { SummaryLevel } from './player-stats.js';
import type { LoadOptions } from './utils.js';

/**
 * Team statistics record
 * Matches the nflverse `stats_team` release schema (nflfastR::calculate_stats),
 * which aggregates official box score statistics to the team level.
 *
 * Week/game fields (week, season_type, opponent_team) are only present in
 * week-level files; season-level files (reg, post, reg+post) omit them.
 */
export interface TeamStatsRecord {
  /** Season year */
  season: Season;
  /** Game week number (week-level files only) */
  week: Week | null;
  /** Team abbreviation */
  team: TeamAbbr;
  /** Season type (REG/POST; week-level files only) */
  season_type: string | null;
  /** Game identifier (week-level files only) */
  game_id?: GameId | null;
  /** Opposing team abbreviation (week-level files only) */
  opponent_team: TeamAbbr | null;

  /** Pass completions */
  completions: number | null;
  /** Pass attempts */
  attempts: number | null;
  /** Passing yards */
  passing_yards: number | null;
  /** Passing touchdowns */
  passing_tds: number | null;
  /** Interceptions thrown */
  passing_interceptions: number | null;
  /** Times sacked */
  sacks_suffered: number | null;
  /** Sack yards lost (negative) */
  sack_yards_lost: number | null;
  /** Fumbles on sacks */
  sack_fumbles: number | null;
  /** Fumbles lost on sacks */
  sack_fumbles_lost: number | null;
  /** Passing air yards */
  passing_air_yards: number | null;
  /** Passing yards after catch */
  passing_yards_after_catch: number | null;
  /** Passing first downs */
  passing_first_downs: number | null;
  /** Passing EPA (Expected Points Added) */
  passing_epa: number | null;
  /** Completion percentage over expected (CPOE) */
  passing_cpoe: number | null;
  /** Passing two point conversions */
  passing_2pt_conversions: number | null;
  passing_10?: number | null;
  passing_16?: number | null;
  passing_20?: number | null;
  passing_40?: number | null;

  /** Number of official rush attempts */
  carries: number | null;
  /** Rushing yards gained */
  rushing_yards: number | null;
  /** Rushing touchdowns */
  rushing_tds: number | null;
  /** Rushing fumbles */
  rushing_fumbles: number | null;
  /** Rushing fumbles lost */
  rushing_fumbles_lost: number | null;
  /** Rushing first downs */
  rushing_first_downs: number | null;
  /** Rushing EPA */
  rushing_epa: number | null;
  /** Rushing two point conversions */
  rushing_2pt_conversions: number | null;
  rushing_10?: number | null;
  rushing_12?: number | null;
  rushing_20?: number | null;
  rushing_40?: number | null;

  /** Receptions */
  receptions: number | null;
  /** Pass targets */
  targets: number | null;
  /** Receiving yards */
  receiving_yards: number | null;
  /** Receiving touchdowns */
  receiving_tds: number | null;
  /** Receiving fumbles */
  receiving_fumbles: number | null;
  /** Receiving fumbles lost */
  receiving_fumbles_lost: number | null;
  /** Receiving air yards */
  receiving_air_yards: number | null;
  /** Receiving yards after catch */
  receiving_yards_after_catch: number | null;
  /** Receiving first downs */
  receiving_first_downs: number | null;
  /** Receiving EPA */
  receiving_epa: number | null;
  /** Receiving two point conversions */
  receiving_2pt_conversions: number | null;
  receiving_10?: number | null;
  receiving_16?: number | null;
  receiving_20?: number | null;
  receiving_40?: number | null;

  /** Special teams touchdowns */
  special_teams_tds: number | null;

  /** Solo tackles */
  def_tackles_solo: number | null;
  /** Tackles with assists */
  def_tackles_with_assist: number | null;
  /** Assists on tackles */
  def_tackle_assists: number | null;
  /** Tackles for loss */
  def_tackles_for_loss: number | null;
  /** Tackles for loss yards */
  def_tackles_for_loss_yards: number | null;
  /** Fumbles forced */
  def_fumbles_forced: number | null;
  /** Sacks recorded by the defense */
  def_sacks: number | null;
  /** Sack yards recorded by the defense */
  def_sack_yards: number | null;
  /** Quarterback hits */
  def_qb_hits: number | null;
  /** Interceptions by the defense */
  def_interceptions: number | null;
  /** Interception return yards */
  def_interception_yards: number | null;
  /** Passes defended */
  def_pass_defended: number | null;
  /** Defensive touchdowns */
  def_tds: number | null;
  /** Defensive fumbles */
  def_fumbles: number | null;
  /** Safeties */
  def_safeties: number | null;
  def_punt_blocks?: number | null;
  def_pat_blocks?: number | null;
  def_fg_blocks?: number | null;
  def_2pt_atts?: number | null;
  def_2pt_made?: number | null;

  /** Miscellaneous yards */
  misc_yards: number | null;
  /** Own fumbles recovered */
  fumble_recovery_own: number | null;
  /** Own fumble recovery yards */
  fumble_recovery_yards_own: number | null;
  /** Opponent fumbles recovered */
  fumble_recovery_opp: number | null;
  /** Opponent fumble recovery yards */
  fumble_recovery_yards_opp: number | null;
  /** Fumble recovery touchdowns */
  fumble_recovery_tds: number | null;
  /** Penalties committed */
  penalties: number | null;
  /** Penalty yards */
  penalty_yards: number | null;
  /** Timeouts charged */
  timeouts: number | null;
  fumbles_forced_by_opp?: number | null;
  fumbles_not_forced?: number | null;
  fumbles_out_of_bounds?: number | null;
  fumbles_total?: number | null;
  fumbles_lost_total?: number | null;

  /** Punt returns */
  punt_returns: number | null;
  /** Punt return yards */
  punt_return_yards: number | null;
  /** Kickoff returns */
  kickoff_returns: number | null;
  /** Kickoff return yards */
  kickoff_return_yards: number | null;

  /** Field goals made */
  fg_made: number | null;
  /** Field goal attempts */
  fg_att: number | null;
  /** Field goal misses */
  fg_missed: number | null;
  /** Field goals blocked */
  fg_blocked: number | null;
  /** Longest field goal made */
  fg_long: number | null;
  /** Field goal percentage */
  fg_pct: number | null;
  /** Field goals made from 0-19 yards */
  fg_made_0_19: number | null;
  /** Field goals made from 20-29 yards */
  fg_made_20_29: number | null;
  /** Field goals made from 30-39 yards */
  fg_made_30_39: number | null;
  /** Field goals made from 40-49 yards */
  fg_made_40_49: number | null;
  /** Field goals made from 50-59 yards */
  fg_made_50_59: number | null;
  /** Field goals made from 60+ yards */
  fg_made_60_: number | null;
  /** Field goals missed from 0-19 yards */
  fg_missed_0_19: number | null;
  /** Field goals missed from 20-29 yards */
  fg_missed_20_29: number | null;
  /** Field goals missed from 30-39 yards */
  fg_missed_30_39: number | null;
  /** Field goals missed from 40-49 yards */
  fg_missed_40_49: number | null;
  /** Field goals missed from 50-59 yards */
  fg_missed_50_59: number | null;
  /** Field goals missed from 60+ yards */
  fg_missed_60_: number | null;
  /** Distances of field goals made (semicolon-separated list) */
  fg_made_list: string | null;
  /** Distances of field goals missed (semicolon-separated list) */
  fg_missed_list: string | null;
  /** Distances of field goals blocked (semicolon-separated list) */
  fg_blocked_list: string | null;
  /** Total distance of field goals made */
  fg_made_distance: number | null;
  /** Total distance of field goals missed */
  fg_missed_distance: number | null;
  /** Total distance of field goals blocked */
  fg_blocked_distance: number | null;
  /** Extra points made */
  pat_made: number | null;
  /** Extra point attempts */
  pat_att: number | null;
  /** Extra point misses */
  pat_missed: number | null;
  /** Extra points blocked */
  pat_blocked: number | null;
  /** Extra point percentage */
  pat_pct: number | null;
  /** Game-winning field goals made */
  gwfg_made: number | null;
  /** Game-winning field goal attempts */
  gwfg_att: number | null;
  /** Game-winning field goals missed */
  gwfg_missed: number | null;
  /** Game-winning field goals blocked */
  gwfg_blocked: number | null;
  /** Game-winning field goal distance */
  gwfg_distance: number | null;
  pt_att?: number | null;
  pt_blocked?: number | null;
  pt_long?: number | null;
  pt_yards?: number | null;
  pt_inside_20?: number | null;
  pt_out_of_bounds?: number | null;
  pt_downed?: number | null;
  pt_touchback?: number | null;
  pt_fair_caught?: number | null;
  pt_returned?: number | null;
  pt_return_yards?: number | null;
  pt_return_tds?: number | null;
  pt_net_yards?: number | null;

  /** Allow for additional fields as the dataset evolves */
  [key: string]: string | number | boolean | null | undefined;
}

export type TeamStatsData = TeamStatsRecord[];

export interface LoadTeamStatsOptions extends LoadOptions<TeamStatsRecord> {
  summaryLevel?: SummaryLevel;
}
