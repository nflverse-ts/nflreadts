import type { DateString, Season, SeasonType, Week } from '../types/common.js';
import { MAX_PLAYOFF_WEEK, MAX_REGULAR_SEASON_WEEK } from '../types/constants.js';

export interface CurrentSeasonOptions {
  roster?: boolean;
}

export interface CurrentWeekOptions {
  useDate?: boolean;
  roster?: boolean;
}

export function parseDate(dateString: DateString): Date {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date string: ${dateString}`);
  }
  return date;
}

export function formatDate(date: Date): DateString {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getToday(): DateString {
  return formatDate(new Date());
}

/**
 * Returns the Wednesday after Labor Day (first Monday of September) for `year`.
 */
export function getSeasonFlipDate(year: number): Date {
  const september1 = new Date(year, 8, 1);
  const firstMonday = 1 + ((8 - september1.getDay()) % 7);
  return new Date(year, 8, firstMonday + 2);
}

/**
 * Returns the NFL season year for `date`.
 * With `roster: true`, flips on March 15; otherwise flips on the Wednesday after Labor Day.
 */
export function getSeasonFromDate(date: Date, options?: boolean | CurrentSeasonOptions): Season {
  const roster = typeof options === 'boolean' ? options : (options?.roster ?? false);
  const year = date.getFullYear();
  const flipDate = roster ? new Date(year, 2, 15) : getSeasonFlipDate(year);
  return date >= flipDate ? year : year - 1;
}

export function getCurrentSeason(options?: boolean | CurrentSeasonOptions): Season {
  return getSeasonFromDate(new Date(), options);
}

export function getSeasonStartDate(season: Season): Date {
  return getSeasonFlipDate(season);
}

export function getSeasonEndDate(season: Season): Date {
  return new Date(season + 1, 1, 15);
}

export function isDateInSeason(date: Date, season: Season): boolean {
  return date >= getSeasonStartDate(season) && date <= getSeasonEndDate(season);
}

/**
 * Synchronous date-based NFL week approximation (1-22), counting weeks from the
 * Wednesday after Labor Day (matching `nflreadpy.get_current_week(use_date=True)`).
 */
export function getCurrentWeekByDate(
  date: Date = new Date(),
  options?: boolean | CurrentSeasonOptions
): Week {
  const seasonYear = getSeasonFromDate(date, options);
  const seasonStart = getSeasonFlipDate(seasonYear);
  if (date < seasonStart) {
    return 1;
  }
  const daysSinceStart = Math.floor((date.getTime() - seasonStart.getTime()) / 86_400_000);
  return Math.min(Math.floor(daysSinceStart / 7) + 1, MAX_PLAYOFF_WEEK);
}

export function generateSeasonRange(startSeason: Season, endSeason: Season): Season[] {
  if (startSeason > endSeason) {
    throw new Error('Start season must be before or equal to end season');
  }
  const seasons = new Array<Season>(endSeason - startSeason + 1);
  for (let i = 0; i < seasons.length; i++) {
    seasons[i] = startSeason + i;
  }
  return seasons;
}

export function generateWeekRange(startWeek: Week, endWeek: Week): Week[] {
  if (startWeek > endWeek) {
    throw new Error('Start week must be before or equal to end week');
  }
  const weeks = new Array<Week>(endWeek - startWeek + 1);
  for (let i = 0; i < weeks.length; i++) {
    weeks[i] = startWeek + i;
  }
  return weeks;
}

export function getWeeksForSeasonType(seasonType: SeasonType): Week[] {
  switch (seasonType) {
    case 'REG':
      return generateWeekRange(1, MAX_REGULAR_SEASON_WEEK);
    case 'POST':
      return generateWeekRange(19, MAX_PLAYOFF_WEEK);
    case 'PRE':
      return generateWeekRange(1, 4);
  }
}

export function isFutureDate(date: Date): boolean {
  return date.getTime() > Date.now();
}

export function isPastDate(date: Date): boolean {
  return date.getTime() < Date.now();
}

export function daysBetween(date1: Date, date2: Date): number {
  return Math.floor(Math.abs(date2.getTime() - date1.getTime()) / 86_400_000);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function formatDateLong(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatDateShort(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
