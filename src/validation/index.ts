import type { Season, SeasonType, TeamAbbr, Week } from '../types/common.js';
import {
  HISTORICAL_TEAMS,
  MAX_PLAYOFF_WEEK,
  MAX_REGULAR_SEASON_WEEK,
  MIN_SEASON,
  NFL_TEAMS,
  SEASON_TYPES,
} from '../types/constants.js';
import { ErrorCode, ValidationError } from '../types/error.js';
import type { DataFileFormat } from '../types/utils.js';
import { cleanTeamAbbrs } from '../utils/cleaning.js';
import { getCurrentSeason } from '../utils/datetime.js';

export interface ValidationResult<T> {
  valid: boolean;
  value?: T;
  error?: ValidationError;
}

export interface SeasonValidationOptions {
  minSeason?: number;
  maxSeason?: number;
  allowFuture?: boolean;
  coerce?: boolean;
}

export interface WeekValidationOptions {
  seasonType?: SeasonType;
  coerce?: boolean;
}

export interface TeamValidationOptions {
  allowHistorical?: boolean;
  normalize?: boolean;
  coerce?: boolean;
}

export interface ArrayValidationOptions {
  minLength?: number;
  maxLength?: number;
  unique?: boolean;
}

const VALID_FORMATS = new Set<string>(['parquet', 'csv']);
const NFL_TEAM_SET = new Set<string>(NFL_TEAMS);
const HISTORICAL_TEAM_SET = new Set<string>(HISTORICAL_TEAMS);
const SEASON_TYPE_SET = new Set<string>(SEASON_TYPES);

export function isValidSeason(season: number): boolean {
  return (
    Number.isInteger(season) && season >= MIN_SEASON && season <= getCurrentSeason({ roster: true })
  );
}

export function assertValidSeason(season: number): asserts season is Season {
  if (!isValidSeason(season)) {
    const maxSeason = getCurrentSeason({ roster: true });
    throw new ValidationError(
      `Invalid season: ${String(season)}. Must be between ${MIN_SEASON} and ${maxSeason}`,
      ErrorCode.INVALID_SEASON,
      { season, minSeason: MIN_SEASON, maxSeason }
    );
  }
}

export function isValidWeek(week: number, seasonType: SeasonType = 'REG'): boolean {
  if (!Number.isInteger(week) || week < 1) {
    return false;
  }
  switch (seasonType) {
    case 'REG':
      return week <= MAX_REGULAR_SEASON_WEEK;
    case 'POST':
      return week >= 19 && week <= MAX_PLAYOFF_WEEK;
    case 'PRE':
      return week <= 4;
  }
}

export function assertValidWeek(
  week: number,
  seasonType: SeasonType = 'REG'
): asserts week is Week {
  if (!isValidWeek(week, seasonType)) {
    const maxWeek =
      seasonType === 'REG' ? MAX_REGULAR_SEASON_WEEK : seasonType === 'POST' ? MAX_PLAYOFF_WEEK : 4;
    throw new ValidationError(
      `Invalid week: ${String(week)} for season type ${seasonType}. Must be between 1 and ${maxWeek}`,
      ErrorCode.INVALID_WEEK,
      { week, seasonType, maxWeek }
    );
  }
}

export function isValidTeam(team: string): boolean {
  return NFL_TEAM_SET.has(team);
}

export function isValidTeamOrHistorical(team: string): boolean {
  return NFL_TEAM_SET.has(team) || HISTORICAL_TEAM_SET.has(team);
}

export function assertValidTeam(team: string, allowHistorical = true): asserts team is TeamAbbr {
  const ok = allowHistorical ? isValidTeamOrHistorical(team) : isValidTeam(team);
  if (!ok) {
    throw new ValidationError(`Invalid team abbreviation: ${team}`, ErrorCode.INVALID_TEAM, {
      team,
      allowHistorical,
    });
  }
}

export function isValidSeasonType(seasonType: string): seasonType is SeasonType {
  return SEASON_TYPE_SET.has(seasonType);
}

export function assertValidSeasonType(seasonType: string): asserts seasonType is SeasonType {
  if (!isValidSeasonType(seasonType)) {
    throw new ValidationError(
      `Invalid season type: ${seasonType}. Must be one of: ${SEASON_TYPES.join(', ')}`,
      ErrorCode.INVALID_PARAMETER,
      { seasonType, validTypes: SEASON_TYPES }
    );
  }
}

export function assertValidFormat(format: string): asserts format is DataFileFormat {
  if (!VALID_FORMATS.has(format)) {
    throw new ValidationError(
      `Invalid format: ${format}. Must be one of: parquet, csv`,
      ErrorCode.INVALID_PARAMETER,
      { format }
    );
  }
}

export function assertOneOf<T extends string>(
  value: unknown,
  allowedValues: readonly T[],
  name: string
): asserts value is T {
  if (typeof value !== 'string' || !allowedValues.includes(value as T)) {
    throw new ValidationError(
      `${name} must be one of: ${allowedValues.join(', ')}, got ${String(value)}`,
      ErrorCode.INVALID_PARAMETER,
      { value, allowedValues, name }
    );
  }
}

export function normalizeTeamAbbr(team: string): string {
  const trimmed = team.trim();
  const cleaned = cleanTeamAbbrs(trimmed, { currentLocation: true, keepNonMatches: false });
  return cleaned ?? trimmed.toUpperCase();
}

function coerceInteger(input: unknown): number | undefined {
  if (typeof input === 'number') {
    return Number.isInteger(input) ? input : undefined;
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed === '' || trimmed.includes('.')) return undefined;
    const num = Number(trimmed);
    return Number.isInteger(num) ? num : undefined;
  }
  return undefined;
}

export function validateSeason(
  input: unknown,
  options: SeasonValidationOptions = {}
): ValidationResult<Season> {
  const { minSeason = MIN_SEASON, allowFuture = false, coerce = true } = options;
  const value = coerce
    ? coerceInteger(input)
    : typeof input === 'number' && Number.isInteger(input)
      ? input
      : undefined;

  if (value === undefined) {
    return {
      valid: false,
      error: new ValidationError(
        `Invalid season value: ${String(input)}. Must be a valid integer.`,
        ErrorCode.INVALID_SEASON,
        { input, minSeason }
      ),
    };
  }

  const currentSeason = getCurrentSeason();
  const maxSeason = options.maxSeason ?? (allowFuture ? currentSeason + 1 : currentSeason);

  if (value < minSeason || value > maxSeason) {
    return {
      valid: false,
      error: new ValidationError(
        `Invalid season: ${value}. Must be between ${minSeason} and ${maxSeason}.`,
        ErrorCode.INVALID_SEASON,
        { season: value, minSeason, maxSeason }
      ),
    };
  }

  return { valid: true, value };
}

export function validateWeek(
  input: unknown,
  options: WeekValidationOptions = {}
): ValidationResult<Week> {
  const { seasonType = 'REG', coerce = true } = options;
  const value = coerce
    ? coerceInteger(input)
    : typeof input === 'number' && Number.isInteger(input)
      ? input
      : undefined;

  if (value === undefined) {
    return {
      valid: false,
      error: new ValidationError(
        `Invalid week value: ${String(input)}. Must be a valid integer.`,
        ErrorCode.INVALID_WEEK,
        { input, seasonType }
      ),
    };
  }

  if (!isValidWeek(value, seasonType)) {
    const maxWeek =
      seasonType === 'REG' ? MAX_REGULAR_SEASON_WEEK : seasonType === 'POST' ? MAX_PLAYOFF_WEEK : 4;
    return {
      valid: false,
      error: new ValidationError(
        `Invalid week: ${value} for season type ${seasonType}. Must be between 1 and ${maxWeek}.`,
        ErrorCode.INVALID_WEEK,
        { week: value, seasonType, maxWeek }
      ),
    };
  }

  return { valid: true, value };
}

export function validateTeam(
  input: unknown,
  options: TeamValidationOptions = {}
): ValidationResult<TeamAbbr> {
  const { allowHistorical = true, normalize = true, coerce = true } = options;
  const raw =
    typeof input === 'string'
      ? input
      : coerce && typeof input === 'number'
        ? String(input)
        : undefined;

  if (!raw || raw.trim() === '') {
    return {
      valid: false,
      error: new ValidationError(
        `Invalid team value: ${String(input)}. Must be a non-empty string.`,
        ErrorCode.INVALID_TEAM,
        { input }
      ),
    };
  }

  const value = normalize ? normalizeTeamAbbr(raw) : coerce ? raw.toUpperCase().trim() : raw.trim();

  const valid = allowHistorical ? isValidTeamOrHistorical(value) : isValidTeam(value);
  if (!valid) {
    return {
      valid: false,
      error: new ValidationError(`Invalid team abbreviation: ${value}.`, ErrorCode.INVALID_TEAM, {
        team: value,
        allowHistorical,
      }),
    };
  }

  return { valid: true, value };
}

export function validateSeasons(
  input: unknown,
  seasonOptions: SeasonValidationOptions = {},
  arrayOptions: ArrayValidationOptions = {}
): ValidationResult<Season[]> {
  const { minLength = 1, maxLength, unique = true } = arrayOptions;
  const items = Array.isArray(input) ? input : [input];

  if (items.length < minLength) {
    return {
      valid: false,
      error: new ValidationError(
        `seasons must contain at least ${minLength} element(s).`,
        ErrorCode.INVALID_SEASON,
        { input, minLength }
      ),
    };
  }
  if (maxLength !== undefined && items.length > maxLength) {
    return {
      valid: false,
      error: new ValidationError(
        `seasons must contain at most ${maxLength} element(s).`,
        ErrorCode.INVALID_SEASON,
        { input, maxLength }
      ),
    };
  }

  const valid: Season[] = [];
  for (const item of items) {
    const res = validateSeason(item, seasonOptions);
    if (!res.valid) {
      return { valid: false, error: res.error! };
    }
    valid.push(res.value!);
  }

  return { valid: true, value: unique ? Array.from(new Set(valid)) : valid };
}

export function validateTeams(
  input: unknown,
  teamOptions: TeamValidationOptions = {},
  arrayOptions: ArrayValidationOptions = {}
): ValidationResult<TeamAbbr[]> {
  const { minLength = 1, maxLength, unique = true } = arrayOptions;
  const items = Array.isArray(input) ? input : [input];

  if (items.length < minLength) {
    return {
      valid: false,
      error: new ValidationError(
        `teams must contain at least ${minLength} element(s).`,
        ErrorCode.INVALID_TEAM,
        { input, minLength }
      ),
    };
  }
  if (maxLength !== undefined && items.length > maxLength) {
    return {
      valid: false,
      error: new ValidationError(
        `teams must contain at most ${maxLength} element(s).`,
        ErrorCode.INVALID_TEAM,
        { input, maxLength }
      ),
    };
  }

  const valid: TeamAbbr[] = [];
  for (const item of items) {
    const res = validateTeam(item, teamOptions);
    if (!res.valid) {
      return { valid: false, error: res.error! };
    }
    valid.push(res.value!);
  }

  return { valid: true, value: unique ? Array.from(new Set(valid)) : valid };
}
