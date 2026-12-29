import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { InvalidDataError } from '../../src/types/error.js';
import { parseCsv, parseParquet } from '../../src/utils/parse.js';

const teamsFixturePath = join(process.cwd(), 'tests/fixtures/teams.parquet');

function readFixtureBuffer(path: string): ArrayBuffer {
  const buf = readFileSync(path);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

describe('parseParquet', () => {
  it('parses real nflverse parquet into plain objects and extracts nflverse metadata', async () => {
    const ab = readFixtureBuffer(teamsFixturePath);
    const { rows, metadata } = await parseParquet<{ team_abbr: string; team_name: string }>(ab);

    expect(rows.length).toBe(36);
    expect(Object.getPrototypeOf(rows[0])).toBe(Object.prototype);
    expect(rows.some((r) => r.team_abbr === 'KC')).toBe(true);
    expect(metadata.nflverseType).toBe('teams data');
    expect(metadata.nflverseTimestamp).toBeTruthy();
  });

  it('supports column projection and pre-materialization row filtering', async () => {
    const ab = readFixtureBuffer(teamsFixturePath);
    const { rows } = await parseParquet<{ team_abbr: string; team_nick: string }>(ab, {
      columns: ['team_nick'],
      filterColumn: 'team_abbr',
      filterValues: new Set(['KC', 'BUF']),
    });

    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0]!)).toEqual(['team_nick']);
    expect(rows.map((r) => r.team_nick).sort()).toEqual(['Bills', 'Chiefs']);
  });

  it('ignores unknown requested columns in Parquet just like CSV', async () => {
    const ab = readFixtureBuffer(teamsFixturePath);
    const mixed = await parseParquet<{ team_nick: string }>(ab, {
      columns: ['team_nick', 'does_not_exist'],
      filterColumn: 'team_abbr',
      filterValues: new Set(['KC']),
    });
    expect(mixed.rows).toEqual([{ team_nick: 'Chiefs' }]);

    const noneExist = await parseParquet<Record<string, unknown>>(ab, {
      columns: ['does_not_exist'],
    });
    expect(noneExist.rows).toHaveLength(36);
    expect(noneExist.rows[0]).toEqual({});
  });

  it('throws InvalidDataError on corrupt parquet bytes', async () => {
    const bad = new TextEncoder().encode('not a parquet file');
    await expect(
      parseParquet(bad.buffer.slice(bad.byteOffset, bad.byteOffset + bad.byteLength))
    ).rejects.toBeInstanceOf(InvalidDataError);
  });
});

describe('parseCsv', () => {
  it('parses RFC-4180 CSV with BOM, quotes, escaped quotes, CRLF, and NA/NULL coercion', () => {
    const csv =
      '\ufeffid,name,score,active,note\r\n' +
      '00-0033873,"Mahomes, ""Pat""",42.5,TRUE,NA\r\n' +
      '00123,"Line 1\nLine 2",NULL,FALSE,""\r\n' +
      '0,Zero,"123 ",NaN,\r\n';

    const rows = parseCsv<{
      id: string | number;
      name: string;
      score: number | string | null;
      active: boolean | null;
      note: string | null;
    }>(csv);

    expect(rows).toHaveLength(3);
    expect(Object.getPrototypeOf(rows[0])).toBe(Object.prototype);
    expect(rows[0]).toEqual({
      id: '00-0033873',
      name: 'Mahomes, "Pat"',
      score: 42.5,
      active: true,
      note: null,
    });
    expect(rows[1]).toEqual({
      id: '00123',
      name: 'Line 1\nLine 2',
      score: null,
      active: false,
      note: null,
    });
    expect(rows[2]).toEqual({
      id: 0,
      name: 'Zero',
      score: '123 ',
      active: null,
      note: null,
    });
  });

  it('supports column projection and pre-materialization row filtering', () => {
    const csv = 'season,team,pts\n2023,KC,25\n2024,KC,30\n2025,BUF,28\n';
    const rows = parseCsv<{ team: string; pts: number }>(csv, {
      columns: ['team', 'pts'],
      filterColumn: 'season',
      filterValues: new Set([2024, 2025]),
    });

    expect(rows).toEqual([
      { team: 'KC', pts: 30 },
      { team: 'BUF', pts: 28 },
    ]);
  });

  it('throws InvalidDataError on unclosed quoted field', () => {
    expect(() => parseCsv('a,b\n"unclosed,1')).toThrow(InvalidDataError);
  });

  it('safely parses digit-prefixed and adversarial header names', () => {
    const weirdCol = 'a"];throw new Error("pwned");//';
    const csv = `"${weirdCol.replace(/"/g, '""')}",normal_col\n1,2\n`;
    expect(parseCsv<Record<string, unknown>>(csv)).toEqual([{ [weirdCol]: 1, normal_col: 2 }]);
    expect(parseCsv<Record<string, unknown>>('40yd,default\n4.32,1\n')).toEqual([
      { '40yd': 4.32, default: 1 },
    ]);
  });
});
