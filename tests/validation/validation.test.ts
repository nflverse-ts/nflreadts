import { describe, expect, it } from 'vitest';

import { ValidationError } from '../../src/types/error.js';
import {
  assertOneOf,
  assertValidFormat,
  assertValidSeason,
  assertValidSeasonType,
  assertValidTeam,
  assertValidWeek,
  isValidSeason,
  isValidSeasonType,
  isValidTeam,
  isValidTeamOrHistorical,
  isValidWeek,
  normalizeTeamAbbr,
  validateSeason,
  validateSeasons,
  validateTeam,
  validateTeams,
  validateWeek,
} from '../../src/validation/index.js';

describe('validation', () => {
  it('validates seasons, weeks, teams, season types, and formats', () => {
    expect(isValidSeason(2024)).toBe(true);
    expect(isValidSeason(1998)).toBe(false);
    expect(() => assertValidSeason(1998)).toThrow(ValidationError);

    expect(isValidWeek(18, 'REG')).toBe(true);
    expect(isValidWeek(19, 'REG')).toBe(false);
    expect(isValidWeek(22, 'POST')).toBe(true);
    expect(isValidWeek(4, 'PRE')).toBe(true);
    expect(() => assertValidWeek(19, 'REG')).toThrow(ValidationError);

    expect(isValidTeam('KC')).toBe(true);
    expect(isValidTeam('OAK')).toBe(false);
    expect(isValidTeamOrHistorical('OAK')).toBe(true);
    expect(() => assertValidTeam('NOPE')).toThrow(ValidationError);

    expect(isValidSeasonType('REG')).toBe(true);
    expect(isValidSeasonType('BAD')).toBe(false);
    expect(() => assertValidSeasonType('BAD')).toThrow(ValidationError);

    expect(() => assertValidFormat('parquet')).not.toThrow();
    expect(() => assertValidFormat('rds')).toThrow(ValidationError);
    expect(() => assertOneOf('x', ['a', 'b'] as const, 'opt')).toThrow(ValidationError);
  });

  it('normalizes team abbreviations using canonical nflverse mappings', () => {
    expect(normalizeTeamAbbr('lar')).toBe('LA');
    expect(normalizeTeamAbbr('AZ')).toBe('ARI');
    expect(normalizeTeamAbbr('PHO')).toBe('ARI');
    expect(normalizeTeamAbbr('WSH')).toBe('WAS');
    expect(normalizeTeamAbbr('Bills')).toBe('BUF');
  });

  it('coerces and validates seasons, weeks, and teams via composite validators', () => {
    expect(validateSeason('2024')).toEqual({ valid: true, value: 2024 });
    expect(validateSeason('2024.5').valid).toBe(false);
    expect(validateSeason(1990, { minSeason: 1920 }).valid).toBe(true);

    expect(validateSeasons([2023, 2024, 2024])).toEqual({ valid: true, value: [2023, 2024] });
    expect(validateSeasons([]).valid).toBe(false);
    expect(validateSeasons([2023, 2024], {}, { maxLength: 1 }).valid).toBe(false);

    expect(validateWeek('5', { seasonType: 'REG' })).toEqual({ valid: true, value: 5 });
    expect(validateWeek('20', { seasonType: 'REG' }).valid).toBe(false);

    expect(validateTeam('az')).toEqual({ valid: true, value: 'ARI' });
    expect(validateTeam('STL', { normalize: false, allowHistorical: true })).toEqual({
      valid: true,
      value: 'STL',
    });
    expect(validateTeam('BAD').valid).toBe(false);

    expect(validateTeams(['kc', 'KC', 'buf'])).toEqual({ valid: true, value: ['KC', 'BUF'] });
    expect(validateTeams([]).valid).toBe(false);
  });
});
