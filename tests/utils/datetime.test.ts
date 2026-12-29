import { describe, expect, it } from 'vitest';

import {
  addDays,
  daysBetween,
  formatDate,
  formatDateLong,
  formatDateShort,
  generateSeasonRange,
  generateWeekRange,
  getCurrentSeason,
  getCurrentWeekByDate,
  getSeasonEndDate,
  getSeasonFlipDate,
  getSeasonFromDate,
  getSeasonStartDate,
  getToday,
  getWeeksForSeasonType,
  isDateInSeason,
  isFutureDate,
  isPastDate,
  parseDate,
} from '../../src/utils/datetime.js';

describe('datetime utilities', () => {
  it('computes Wednesday after Labor Day for season flips across calendar layouts', () => {
    expect(formatDate(getSeasonFlipDate(2024))).toBe('2024-09-04'); // Labor Day Sep 2 -> Wed Sep 4
    expect(formatDate(getSeasonFlipDate(2025))).toBe('2025-09-03'); // Labor Day Sep 1 -> Wed Sep 3
    expect(formatDate(getSeasonFlipDate(2026))).toBe('2026-09-09'); // Labor Day Sep 7 -> Wed Sep 9
  });

  it('supports both standard season flip and March 15 roster season flip', () => {
    expect(getSeasonFromDate(new Date(2026, 8, 8))).toBe(2025);
    expect(getSeasonFromDate(new Date(2026, 8, 9))).toBe(2026);
    expect(getSeasonFromDate(new Date(2026, 2, 14), { roster: true })).toBe(2025);
    expect(getSeasonFromDate(new Date(2026, 2, 15), { roster: true })).toBe(2026);
    expect(getSeasonFromDate(new Date(2026, 5, 1), true)).toBe(2026);
    expect(getCurrentSeason({ roster: true })).toBeGreaterThanOrEqual(getCurrentSeason());
  });

  it('computes date-based current week clamped to 1..22 from Wednesday after Labor Day', () => {
    expect(getCurrentWeekByDate(new Date(2026, 8, 9))).toBe(1);
    expect(getCurrentWeekByDate(new Date(2026, 8, 16))).toBe(2);
    expect(getCurrentWeekByDate(new Date(2026, 8, 8))).toBe(22);
    expect(getCurrentWeekByDate(new Date(2027, 1, 10))).toBe(22);
  });

  it('covers date parsing, formatting, ranges, and comparisons', () => {
    expect(formatDate(parseDate('2025-09-04T12:00:00'))).toBe('2025-09-04');
    expect(() => parseDate('not-a-date')).toThrow();
    expect(getToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(isDateInSeason(new Date(2025, 9, 15), 2025)).toBe(true);
    expect(isDateInSeason(new Date(2025, 7, 1), 2025)).toBe(false);
    expect(formatDate(getSeasonStartDate(2025))).toBe('2025-09-03');
    expect(formatDate(getSeasonEndDate(2025))).toBe('2026-02-15');

    expect(generateSeasonRange(2023, 2025)).toEqual([2023, 2024, 2025]);
    expect(() => generateSeasonRange(2025, 2023)).toThrow();
    expect(generateWeekRange(1, 3)).toEqual([1, 2, 3]);
    expect(() => generateWeekRange(5, 2)).toThrow();
    expect(getWeeksForSeasonType('REG')).toHaveLength(18);
    expect(getWeeksForSeasonType('POST')).toEqual([19, 20, 21, 22]);
    expect(getWeeksForSeasonType('PRE')).toEqual([1, 2, 3, 4]);

    const d1 = new Date(2025, 0, 1);
    const d2 = addDays(d1, 7);
    expect(daysBetween(d1, d2)).toBe(7);
    expect(isFutureDate(new Date(2099, 0, 1))).toBe(true);
    expect(isPastDate(new Date(2000, 0, 1))).toBe(true);
    expect(formatDateLong(d1)).toContain('2025');
    expect(formatDateShort(d1)).toContain('2025');
  });
});
