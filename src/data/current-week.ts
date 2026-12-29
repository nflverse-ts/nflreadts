import type { Week } from '../types/common.js';
import {
  getCurrentSeason,
  getCurrentWeekByDate,
  type CurrentWeekOptions,
} from '../utils/datetime.js';
import { loadSchedules } from './schedules.js';

/**
 * Returns the current NFL week (1-22).
 * By default loads the current season schedule and returns the earliest week with
 * an unplayed game (or max week if all games are complete), matching `nflreadpy` and `nflreadr`.
 * Pass `{ useDate: true }` for a date-based calculation without network access.
 */
export async function getCurrentWeek(options: CurrentWeekOptions = {}): Promise<Week> {
  const { useDate = false, roster = false } = options;
  if (useDate) {
    return getCurrentWeekByDate(new Date(), { roster });
  }

  const season = getCurrentSeason({ roster });
  const result = await loadSchedules(season);
  if (!result.ok) {
    throw result.error;
  }

  let minUnplayedWeek = Infinity;
  let maxWeek = 1;

  for (const game of result.value) {
    const week = game.week;
    if (typeof week !== 'number' || !Number.isFinite(week)) continue;
    if (week > maxWeek) maxWeek = week;
    if (game.result == null && week < minUnplayedWeek) {
      minUnplayedWeek = week;
    }
  }

  return Number.isFinite(minUnplayedWeek) ? minUnplayedWeek : maxWeek;
}
