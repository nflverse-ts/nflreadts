import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  DataNotFoundError,
  Err,
  ErrorCode,
  InvalidDataError,
  NetworkError,
  NflReadError,
  Ok,
  RequestAbortedError,
  TimeoutError,
  ValidationError,
  isErr,
  isOk,
  mapError,
  mapResult,
  unwrap,
  unwrapOr,
  version,
} from '../../src/index.js';
import { toNflReadError } from '../../src/types/error.js';

describe('errors, Result helpers, and package metadata', () => {
  it('exports all error classes and ErrorCode as runtime values', () => {
    const net = new NetworkError('net');
    const timeout = new TimeoutError('timeout');
    const aborted = new RequestAbortedError('aborted');
    const missing = new DataNotFoundError('missing');
    const invalid = new InvalidDataError('invalid');
    const val = new ValidationError('bad', ErrorCode.INVALID_SEASON);

    expect(net).toBeInstanceOf(NflReadError);
    expect(net.code).toBe(ErrorCode.NETWORK_ERROR);
    expect(timeout.code).toBe(ErrorCode.TIMEOUT);
    expect(aborted.code).toBe(ErrorCode.REQUEST_ABORTED);
    expect(missing.code).toBe(ErrorCode.DATA_NOT_FOUND);
    expect(invalid.code).toBe(ErrorCode.INVALID_DATA);
    expect(val.code).toBe(ErrorCode.INVALID_SEASON);
    expect(net.toJSON()['code']).toBe(ErrorCode.NETWORK_ERROR);

    expect(toNflReadError(net)).toBe(net);
    expect(toNflReadError(new Error('plain'))).toBeInstanceOf(NflReadError);
    expect(toNflReadError('str').message).toBe('str');
  });

  it('implements Ok/Err Result combinators', () => {
    const ok = Ok(42);
    const err = Err(new NetworkError('fail'));

    expect(isOk(ok)).toBe(true);
    expect(isErr(err)).toBe(true);
    expect(unwrap(ok)).toBe(42);
    expect(() => unwrap(err)).toThrow(NetworkError);
    expect(unwrapOr(ok, 0)).toBe(42);
    expect(unwrapOr(err, 0)).toBe(0);
    expect(mapResult(ok, (n) => n * 2)).toEqual({ ok: true, value: 84 });
    expect(mapResult(err, (n: number) => n * 2)).toBe(err);
    expect(mapError(err, (e) => e.code)).toEqual({ ok: false, error: ErrorCode.NETWORK_ERROR });
    expect(mapError(ok, () => 'x')).toBe(ok);
  });

  it('keeps fallback version aligned with package.json', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      version: string;
    };
    expect(version).toBe(pkg.version);
  });
});
