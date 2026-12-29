import type { DateString, GameType, PlayerId, Season, TeamAbbr, Week } from './common.js';
import type { LoadOptions } from './utils.js';

/**
 * Weekly roster record
 * One row per player per team per week, reflecting the roster as of that week.
 * Matches the nflverse `weekly_rosters` release schema.
 */
export interface WeeklyRosterRecord {
  /** Season year */
  season: Season;
  /** Team abbreviation */
  team: TeamAbbr;
  /** Week number the roster snapshot applies to */
  week: Week;
  /** Game type for the given week (REG/POST/PRE) */
  game_type: GameType | null;

  /** Position as listed by the NFL */
  position: string | null;
  /** Position on the team depth chart */
  depth_chart_position: string | null;
  /** Jersey number */
  jersey_number: number | string | null;
  /** Roster status code (e.g., ACT, RES, DEV) */
  status: string | null;
  /** Detailed roster status abbreviation (e.g., A01, P07) */
  status_description_abbr: string | null;
  /** Full player name */
  full_name: string | null;
  /** First name */
  first_name: string | null;
  /** Last name */
  last_name: string | null;
  /** Name the player goes by on the field */
  football_name: string | null;
  /** Birth date (YYYY-MM-DD) */
  birth_date: Date | DateString | null;
  /** Height in inches */
  height: number | null;
  /** Weight in pounds */
  weight: number | null;
  /** College attended */
  college: string | null;
  /** Seasons of NFL experience */
  years_exp: number | null;
  /** Player headshot image URL */
  headshot_url: string | null;
  /** Position assigned by Next Gen Stats */
  ngs_position: string | null;

  /** Player's GSIS ID - use this to join to other nflverse sources */
  gsis_id: PlayerId | null;
  /** ESPN player ID */
  espn_id: string | number | null;
  /** Sportradar player ID */
  sportradar_id: string | null;
  /** Yahoo player ID */
  yahoo_id: string | number | null;
  /** Rotowire player ID */
  rotowire_id: string | number | null;
  /** Pro Football Focus player ID */
  pff_id: string | number | null;
  /** Pro Football Reference player ID */
  pfr_id: string | null;
  /** FantasyData player ID */
  fantasy_data_id: string | number | null;
  /** Sleeper player ID */
  sleeper_id: string | number | null;
  /** Elias Sports Bureau ID */
  esb_id: string | null;
  /** GSIS integer ID */
  gsis_it_id: string | number | null;
  /** NFL smart ID */
  smart_id: string | null;

  /** Year the player entered the league */
  entry_year: number | null;
  /** Player's rookie season */
  rookie_year: number | null;
  /** Team that drafted the player */
  draft_club: string | null;
  /** Overall draft pick number */
  draft_number: number | null;

  /** Allow for additional fields as the dataset evolves */
  [key: string]: string | number | boolean | Date | null | undefined;
}

export type WeeklyRosterData = WeeklyRosterRecord[];

export type LoadRostersWeeklyOptions = LoadOptions<WeeklyRosterRecord>;
