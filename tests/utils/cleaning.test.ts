import { describe, expect, it } from 'vitest';

import { ValidationError } from '../../src/types/error.js';
import { cleanHomeaway, cleanPlayerNames, cleanTeamAbbrs } from '../../src/utils/cleaning.js';
import {
  playerNameMapping,
  teamAbbrMapping,
  teamAbbrMappingNorelocate,
} from '../../src/utils/datasets.js';
import { nflverseGameId } from '../../src/utils/game-id.js';
import { attachMetadata, getMetadata } from '../../src/utils/metadata.js';

describe('canonical mapping datasets', () => {
  it('exposes upstream team and player mappings', () => {
    expect(teamAbbrMapping()['AZ']).toBe('ARI');
    expect(teamAbbrMapping()['PHO']).toBe('ARI');
    expect(teamAbbrMapping()['OAK']).toBe('LV');
    expect(teamAbbrMapping()['BILLS']).toBe('BUF');
    expect(teamAbbrMappingNorelocate()['OAK']).toBe('OAK');
    expect(teamAbbrMappingNorelocate()['STL']).toBe('STL');
    expect(teamAbbrMappingNorelocate()['SD']).toBe('SD');
    expect(playerNameMapping()['Mitch Trubisky']).toBe('Mitchell Trubisky');
    expect(playerNameMapping()['Elerson G Smith']).toBe('Elerson Smith');
  });
});

describe('cleanTeamAbbrs', () => {
  it('standardizes abbreviations, full names, nicknames, and historical franchises', () => {
    expect(
      cleanTeamAbbrs(['AZ', 'PHO', 'LAR', 'WSH', 'OAK', 'Los Angeles Chargers', 'Bills'])
    ).toEqual(['ARI', 'ARI', 'LA', 'WAS', 'LV', 'LAC', 'BUF']);
    expect(cleanTeamAbbrs('STL', { currentLocation: false })).toBe('STL');
    expect(cleanTeamAbbrs(['KC', 'UNKNOWN', null], { keepNonMatches: true })).toEqual([
      'KC',
      'UNKNOWN',
      null,
    ]);
    expect(cleanTeamAbbrs(['KC', 'UNKNOWN'], { keepNonMatches: false })).toEqual(['KC', null]);
  });
});

describe('cleanPlayerNames', () => {
  it('handles suffixes (with/without periods), curly apostrophes, Last/First, ASCII, and name DB', () => {
    expect(
      cleanPlayerNames([
        'Marvin Harrison Jr',
        'Marvin Harrison Jr.',
        'Steve Smith Sr',
        'Patrick Mahomes II',
        'Robert Griffin III',
        'Le’Veon Bell',
        'Elerson G. Smith',
        'Trubisky, Mitch',
        'José Ramírez',
        null,
      ])
    ).toEqual([
      'Marvin Harrison',
      'Marvin Harrison',
      'Steve Smith',
      'Patrick Mahomes',
      'Robert Griffin',
      'LeVeon Bell',
      'Elerson Smith',
      'Mitchell Trubisky',
      'Jose Ramirez',
      null,
    ]);

    expect(cleanPlayerNames('A.J. Brown', { lowercase: true })).toBe('aj brown');
    expect(
      cleanPlayerNames('Trubisky, Mitch', { convertLastfirst: false, useNameDatabase: false })
    ).toBe('Trubisky Mitch');
  });
});

describe('cleanHomeaway', () => {
  it('expands game rows into home/away rows, handles neutral sites, inverts columns, and preserves metadata', () => {
    const games = [
      {
        game_id: '2025_01_KC_BUF',
        home_team: 'BUF',
        away_team: 'KC',
        home_score: 27,
        away_score: 24,
        result: 3,
        spread_line: -2.5,
        location: 'Home',
      },
      {
        game_id: '2025_05_NYJ_MIN',
        home_team: 'MIN',
        away_team: 'NYJ',
        home_score: 23,
        away_score: 17,
        result: 6,
        spread_line: -3,
        location: 'Neutral',
      },
    ];
    attachMetadata(games, { nflverseType: 'games and schedules' });

    const out = cleanHomeaway(games, { invert: ['result', 'spread_line'] });
    expect(out).toHaveLength(4);
    expect(out[0]).toMatchObject({
      game_id: '2025_01_KC_BUF',
      team: 'BUF',
      opponent: 'KC',
      team_score: 27,
      opponent_score: 24,
      result: 3,
      spread_line: -2.5,
      location: 'home',
    });
    expect(out[1]).toMatchObject({
      game_id: '2025_01_KC_BUF',
      team: 'KC',
      opponent: 'BUF',
      team_score: 24,
      opponent_score: 27,
      result: -3,
      spread_line: 2.5,
      location: 'away',
    });
    expect(out[2]!['location']).toBe('neutral');
    expect(out[3]!['location']).toBe('neutral');
    expect(getMetadata(out)?.nflverseType).toBe('games and schedules');
  });

  it('throws on mismatched home/away columns', () => {
    expect(() => cleanHomeaway([{ home_only: 1 }])).toThrow(/do not match/);
  });
});

describe('nflverseGameId', () => {
  it('formats scalar and broadcast vector inputs using norelocate team abbreviations', () => {
    expect(nflverseGameId(2025, 1, 'kc', 'Bills')).toBe('2025_01_KC_BUF');
    expect(nflverseGameId(2015, 12, 'OAK', 'STL')).toBe('2015_12_OAK_STL');
    expect(nflverseGameId(2025, [1, 2], 'KC', ['BUF', 'SF'])).toEqual([
      '2025_01_KC_BUF',
      '2025_02_KC_SF',
    ]);
  });

  it('rejects out-of-range seasons, invalid weeks, bad teams, and mismatched lengths', () => {
    expect(() => nflverseGameId(1998, 1, 'KC', 'BUF')).toThrow(ValidationError);
    expect(() => nflverseGameId(2025, 23, 'KC', 'BUF')).toThrow(ValidationError);
    expect(() => nflverseGameId(2025, 1, 'NOPE', 'BUF')).toThrow(ValidationError);
    expect(() => nflverseGameId([2024, 2025], [1, 2, 3], 'KC', 'BUF')).toThrow(ValidationError);
  });
});
