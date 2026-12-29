import {
  PLAYER_NAME_MAPPING,
  TEAM_ABBR_MAPPING,
  TEAM_ABBR_MAPPING_NORELOCATE,
} from './datasets.js';
import { copyMetadata } from './metadata.js';

const ASCII_REPLACEMENTS: Record<string, string> = {
  Æ: 'AE',
  æ: 'ae',
  Œ: 'OE',
  œ: 'oe',
  Ø: 'O',
  ø: 'o',
  Ð: 'D',
  ð: 'd',
  Đ: 'D',
  đ: 'd',
  Þ: 'TH',
  þ: 'th',
  ẞ: 'SS',
  ß: 'ss',
  Ł: 'L',
  ł: 'l',
  Ħ: 'H',
  ħ: 'h',
  Ŧ: 'T',
  ŧ: 't',
  ı: 'i',
  ʻ: "'",
  ʼ: "'",
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '‐': '-',
  '‑': '-',
  '–': '-',
  '—': '-',
};

const COMBINING_MARKS_RE = /[\u0300-\u036f]/g;
const LAST_FIRST_RE = /^(.+), (.+)$/;
const NAME_SUFFIX_AND_PUNCT_RE = / (?:Jr\.?|Sr\.?|III|II|IV|V)$|['’.,]/gi;

function isAscii(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) > 0x7f) return false;
  }
  return true;
}

export interface CleanTeamAbbrsOptions {
  currentLocation?: boolean;
  keepNonMatches?: boolean;
}

export interface CleanPlayerNamesOptions {
  lowercase?: boolean;
  convertLastfirst?: boolean;
  useNameDatabase?: boolean;
  convertToAscii?: boolean;
}

export interface CleanHomeawayOptions {
  invert?: readonly string[];
}

function matchTeamAbbr(value: string, currentLocation: boolean): string | null {
  const table = currentLocation ? TEAM_ABBR_MAPPING : TEAM_ABBR_MAPPING_NORELOCATE;
  return table[value.toUpperCase()] ?? null;
}

export function cleanTeamAbbrs(abbr: string, options?: CleanTeamAbbrsOptions): string | null;
export function cleanTeamAbbrs(
  abbr: readonly (string | null | undefined)[],
  options?: CleanTeamAbbrsOptions
): (string | null)[];
export function cleanTeamAbbrs(
  abbr: string | readonly (string | null | undefined)[],
  options: CleanTeamAbbrsOptions = {}
): string | null | (string | null)[] {
  const { currentLocation = true, keepNonMatches = true } = options;

  const cleanOne = (val: string | null | undefined): string | null => {
    if (val == null) return null;
    const matched = matchTeamAbbr(val, currentLocation);
    if (matched !== null) return matched;
    return keepNonMatches ? val : null;
  };

  return typeof abbr === 'string' ? cleanOne(abbr) : abbr.map(cleanOne);
}

function toAscii(name: string): string {
  if (isAscii(name)) {
    return name;
  }
  const normalized = name.normalize('NFC');
  let out = '';
  for (const ch of normalized) {
    const direct = ASCII_REPLACEMENTS[ch];
    if (direct !== undefined) {
      out += direct;
      continue;
    }
    const base = ch.normalize('NFKD').replace(COMBINING_MARKS_RE, '');
    out += isAscii(base) ? base : ch;
  }
  return out;
}

export function cleanPlayerNames(name: string, options?: CleanPlayerNamesOptions): string;
export function cleanPlayerNames(
  names: readonly (string | null | undefined)[],
  options?: CleanPlayerNamesOptions
): (string | null)[];
export function cleanPlayerNames(
  input: string | readonly (string | null | undefined)[],
  options: CleanPlayerNamesOptions = {}
): string | (string | null)[] {
  const {
    lowercase = false,
    convertLastfirst = true,
    useNameDatabase = true,
    convertToAscii = true,
  } = options;

  const cleanOne = (val: string | null | undefined): string | null => {
    if (val == null) return null;
    let s = convertToAscii ? toAscii(val) : val;
    s = s.replace(/\s+/g, ' ').trim();
    if (convertLastfirst) {
      s = s.replace(LAST_FIRST_RE, '$2 $1');
    }
    s = s.replace(NAME_SUFFIX_AND_PUNCT_RE, '');
    if (useNameDatabase) {
      s = PLAYER_NAME_MAPPING[s] ?? s;
    }
    return lowercase ? s.toLowerCase() : s;
  };

  return typeof input === 'string' ? (cleanOne(input) ?? '') : input.map(cleanOne);
}

function renamePerspectiveColumn(column: string, team: string, opponent: string): string {
  let col = column;
  if (col.startsWith(`${team}_`)) {
    col = `team_${col.slice(team.length + 1)}`;
  } else if (col.startsWith(`${opponent}_`)) {
    col = `opponent_${col.slice(opponent.length + 1)}`;
  }
  if (col.endsWith(`_${team}`)) {
    col = col.slice(0, -(team.length + 1));
  } else if (col.endsWith(`_${opponent}`)) {
    col = `${col.slice(0, -(opponent.length + 1))}_opponent`;
  }
  col = col.replace('team_team', 'team').replace('opponent_team', 'opponent');
  return col;
}

/**
 * Convert game-level records (one row per game with `home_`/`away_` or `_home`/`_away` columns)
 * into team-level records (two rows per game, home team first), matching `nflreadr::clean_homeaway()`.
 */
export function cleanHomeaway<T extends Record<string, unknown>>(
  records: readonly T[],
  options: CleanHomeawayOptions = {}
): Record<string, unknown>[] {
  if (records.length === 0) {
    return [];
  }

  const keys = Object.keys(records[0]!);
  const homeRename = keys.map((k) => [k, renamePerspectiveColumn(k, 'home', 'away')] as const);
  const awayRename = keys.map((k) => [k, renamePerspectiveColumn(k, 'away', 'home')] as const);

  const awayTargetSet = new Set(awayRename.map(([, dst]) => dst));
  const unmatched = homeRename.map(([, dst]) => dst).filter((dst) => !awayTargetSet.has(dst));
  if (unmatched.length > 0) {
    throw new Error(`Home and away columns do not match: ${unmatched.sort().join(', ')}`);
  }

  const invertSet = new Set(options.invert ?? []);
  const out = new Array<Record<string, unknown>>(records.length * 2);

  for (let i = 0; i < records.length; i++) {
    const row = records[i]!;
    const isNeutral = row['location'] === 'Neutral';

    const homeRow: Record<string, unknown> = {};
    for (const [src, dst] of homeRename) {
      homeRow[dst] = row[src];
    }
    homeRow['location'] = isNeutral ? 'neutral' : 'home';

    const awayRow: Record<string, unknown> = {};
    for (const [src, dst] of awayRename) {
      const value = row[src];
      awayRow[dst] =
        invertSet.has(dst) && typeof value === 'number' && Number.isFinite(value)
          ? value === 0
            ? 0
            : -value
          : value;
    }
    awayRow['location'] = isNeutral ? 'neutral' : 'away';

    out[i * 2] = homeRow;
    out[i * 2 + 1] = awayRow;
  }

  return copyMetadata(records, out);
}
