import { MAX_PLAYOFF_WEEK, MIN_SEASON } from '../types/constants.js';
import { ErrorCode, ValidationError } from '../types/error.js';
import { TEAM_ABBR_MAPPING_NORELOCATE } from './datasets.js';
import { getCurrentSeason } from './datetime.js';

function checkSeason(value: number, maxSeason: number): number {
  if (!Number.isInteger(value) || value < MIN_SEASON || value > maxSeason) {
    throw new ValidationError(
      `season must be an integer between ${MIN_SEASON} and ${maxSeason}, got ${String(value)}`,
      ErrorCode.INVALID_SEASON,
      { season: value, minSeason: MIN_SEASON, maxSeason }
    );
  }
  return value;
}

function checkWeek(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_PLAYOFF_WEEK) {
    throw new ValidationError(
      `week must be an integer between 1 and ${MAX_PLAYOFF_WEEK}, got ${String(value)}`,
      ErrorCode.INVALID_WEEK,
      { week: value }
    );
  }
  return value;
}

function checkTeam(role: 'away' | 'home', value: string): string {
  const mapped = TEAM_ABBR_MAPPING_NORELOCATE[value.toUpperCase()];
  if (mapped === undefined) {
    throw new ValidationError(
      `Invalid ${role} team abbreviation: ${value}`,
      ErrorCode.INVALID_TEAM,
      {
        role,
        team: value,
      }
    );
  }
  return mapped;
}

export function nflverseGameId(season: number, week: number, away: string, home: string): string;
export function nflverseGameId(
  season: number | readonly number[],
  week: number | readonly number[],
  away: string | readonly string[],
  home: string | readonly string[]
): string[];
export function nflverseGameId(
  season: number | readonly number[],
  week: number | readonly number[],
  away: string | readonly string[],
  home: string | readonly string[]
): string | string[] {
  const maxSeason = getCurrentSeason({ roster: true });
  if (
    typeof season === 'number' &&
    typeof week === 'number' &&
    typeof away === 'string' &&
    typeof home === 'string'
  ) {
    const s = checkSeason(season, maxSeason);
    const w = checkWeek(week);
    const a = checkTeam('away', away);
    const h = checkTeam('home', home);
    return `${s}_${String(w).padStart(2, '0')}_${a}_${h}`;
  }

  const seasons = (typeof season === 'number' ? [season] : season).map((v) =>
    checkSeason(v, maxSeason)
  );
  const weeks = (typeof week === 'number' ? [week] : week).map(checkWeek);
  const aways = (typeof away === 'string' ? [away] : away).map((v) => checkTeam('away', v));
  const homes = (typeof home === 'string' ? [home] : home).map((v) => checkTeam('home', v));

  const lengths = [seasons.length, weeks.length, aways.length, homes.length];
  const nonOne = new Set(lengths.filter((l) => l !== 1));
  if (nonOne.size > 1) {
    throw new ValidationError(
      `Arguments must have the same length or length 1, got lengths [${lengths.join(', ')}]`,
      ErrorCode.INVALID_PARAMETER,
      { lengths }
    );
  }

  const length = nonOne.size === 1 ? [...nonOne][0]! : 1;
  const out = new Array<string>(length);
  for (let i = 0; i < length; i++) {
    const s = seasons.length === 1 ? seasons[0]! : seasons[i]!;
    const w = weeks.length === 1 ? weeks[0]! : weeks[i]!;
    const a = aways.length === 1 ? aways[0]! : aways[i]!;
    const h = homes.length === 1 ? homes[0]! : homes[i]!;
    out[i] = `${s}_${String(w).padStart(2, '0')}_${a}_${h}`;
  }
  return out;
}
