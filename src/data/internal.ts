import { evictCachedBytes } from '../client/cache.js';
import { fetchAssetBytes, maybeDecompressGzip } from '../client/fetch.js';
import { getConfig } from '../config/manager.js';
import type { Season } from '../types/common.js';
import {
  Err,
  ErrorCode,
  Ok,
  ValidationError,
  toNflReadError,
  type NflReadError,
  type Result,
} from '../types/error.js';
import type { DataFileFormat, LoadOptions } from '../types/utils.js';
import { attachMetadata, copyMetadata, type NflverseMetadata } from '../utils/metadata.js';
import { parseCsv, parseParquet } from '../utils/parse.js';
import { assertValidFormat } from '../validation/index.js';

export type SeasonInput = Season | Season[] | true;

export interface ParsedAsset<T> {
  rows: T[];
  metadata: NflverseMetadata;
}

export async function fetchAndParse<T>(
  url: string,
  format: DataFileFormat,
  options: {
    signal?: AbortSignal;
    cache?: boolean;
    cacheTtl?: number;
    forceRefresh?: boolean;
    columns?: readonly string[];
    filterColumn?: string;
    filterValues?: ReadonlySet<unknown>;
  } = {}
): Promise<ParsedAsset<T>> {
  const bytes = await fetchAssetBytes(url, {
    ...(options.signal !== undefined ? { signal: options.signal } : {}),
    ...(options.cache !== undefined ? { cache: options.cache } : {}),
    ...(options.cacheTtl !== undefined ? { cacheTtl: options.cacheTtl } : {}),
    ...(options.forceRefresh !== undefined ? { forceRefresh: options.forceRefresh } : {}),
  });

  const parseOpts = {
    ...(options.columns !== undefined ? { columns: options.columns } : {}),
    ...(options.filterColumn !== undefined ? { filterColumn: options.filterColumn } : {}),
    ...(options.filterValues !== undefined ? { filterValues: options.filterValues } : {}),
  };

  try {
    if (format === 'parquet') {
      const parsed = await parseParquet<T>(bytes, parseOpts);
      attachMetadata(parsed.rows, parsed.metadata);
      return parsed;
    }

    const raw = await maybeDecompressGzip(bytes);
    const rows = parseCsv<T>(raw, parseOpts);
    return { rows, metadata: {} };
  } catch (error) {
    const useCache = options.cache ?? getConfig().cache.enabled;
    if (useCache) {
      await evictCachedBytes(url);
    }
    throw error;
  }
}

export function concatSeasons<T>(arrays: readonly T[][]): T[] {
  if (arrays.length === 0) return [];
  if (arrays.length === 1) return arrays[0]!;

  let total = 0;
  for (const arr of arrays) {
    total += arr.length;
  }
  const out = new Array<T>(total);
  let offset = 0;
  for (const arr of arrays) {
    const len = arr.length;
    for (let i = 0; i < len; i++) {
      out[offset++] = arr[i]!;
    }
  }
  return out;
}

export async function mapWithConcurrency<I, O>(
  items: readonly I[],
  concurrency: number,
  fn: (item: I, index: number) => Promise<O>
): Promise<O[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(Math.floor(concurrency), items.length));
  const results = new Array<O>(items.length);
  let nextIndex = 0;
  let failed = false;

  async function worker(): Promise<void> {
    while (!failed && nextIndex < items.length) {
      const idx = nextIndex++;
      try {
        results[idx] = await fn(items[idx]!, idx);
      } catch (err) {
        failed = true;
        throw err;
      }
    }
  }

  if (limit === 1) {
    await worker();
    return results;
  }

  const workers = new Array<Promise<void>>(limit);
  for (let i = 0; i < limit; i++) {
    workers[i] = worker();
  }
  await Promise.all(workers);
  return results;
}

export interface SeasonBounds {
  minSeason?: number;
  maxSeason?: number;
  defaultSeason: number;
  allMaxSeason?: number;
}

export function resolveSeasonList(
  seasons: SeasonInput | undefined,
  bounds: SeasonBounds
): Season[] {
  const { minSeason, maxSeason, defaultSeason, allMaxSeason } = bounds;

  if (seasons === undefined) {
    return [defaultSeason];
  }

  if (seasons === true) {
    if (minSeason === undefined) {
      throw new ValidationError(
        'Cannot expand seasons=true without a minimum season bound',
        ErrorCode.INVALID_SEASON
      );
    }
    const upper = allMaxSeason ?? maxSeason ?? defaultSeason;
    const count = Math.max(0, upper - minSeason + 1);
    const out = new Array<Season>(count);
    for (let i = 0; i < count; i++) {
      out[i] = minSeason + i;
    }
    return out;
  }

  const list = Array.isArray(seasons) ? seasons : [seasons];
  if (list.length === 0) {
    throw new ValidationError(
      'seasons must contain at least one season',
      ErrorCode.INVALID_SEASON,
      { seasons }
    );
  }

  const seen = new Set<number>();
  const resolved: Season[] = [];
  for (const s of list) {
    if (typeof s !== 'number' || !Number.isInteger(s)) {
      throw new ValidationError(
        `Invalid season: ${String(s)}. Must be an integer.`,
        ErrorCode.INVALID_SEASON,
        { season: s }
      );
    }
    if ((minSeason !== undefined && s < minSeason) || (maxSeason !== undefined && s > maxSeason)) {
      throw new ValidationError(
        `Invalid season: ${s}. Must be between ${minSeason ?? '-∞'} and ${maxSeason ?? '∞'}.`,
        ErrorCode.INVALID_SEASON,
        { season: s, minSeason, maxSeason }
      );
    }
    if (!seen.has(s)) {
      seen.add(s);
      resolved.push(s);
    }
  }
  return resolved;
}

export interface SnapshotLoaderSpec<T> {
  url: (format: DataFileFormat) => string;
  defaultFormat?: DataFileFormat;
  options?: LoadOptions<T>;
  filterColumn?: string;
  filterValues?: ReadonlySet<unknown>;
  transform?: (rows: T[]) => T[];
}

export async function loadSnapshot<T>(
  spec: SnapshotLoaderSpec<T>
): Promise<Result<T[], NflReadError>> {
  const options = spec.options ?? {};
  const format = options.format ?? spec.defaultFormat ?? 'parquet';

  try {
    assertValidFormat(format);
    const { rows, metadata } = await fetchAndParse<T>(spec.url(format), format, {
      ...options,
      ...(spec.filterColumn !== undefined && spec.filterValues !== undefined
        ? { filterColumn: spec.filterColumn, filterValues: spec.filterValues }
        : {}),
    });
    const out = spec.transform ? spec.transform(rows) : rows;
    if (out !== rows) {
      copyMetadata(rows, out);
    } else {
      attachMetadata(out, metadata);
    }
    return Ok(out);
  } catch (error) {
    return Err(toNflReadError(error));
  }
}

export interface FilteredLoaderSpec<T> {
  seasons: SeasonInput | undefined;
  defaultAll: boolean;
  defaultSeason: number;
  minSeason?: number;
  maxSeason?: number;
  seasonColumn?: string;
  defaultFormat?: DataFileFormat;
  url: (format: DataFileFormat) => string;
  options?: LoadOptions<T>;
  transform?: (rows: T[]) => T[];
}

export async function loadFiltered<T>(
  spec: FilteredLoaderSpec<T>
): Promise<Result<T[], NflReadError>> {
  const options = spec.options ?? {};
  const format = options.format ?? spec.defaultFormat ?? 'parquet';

  try {
    assertValidFormat(format);
    const loadAll = spec.seasons === true || (spec.seasons === undefined && spec.defaultAll);
    const filterSet = loadAll
      ? undefined
      : new Set<unknown>(
          resolveSeasonList(spec.seasons, {
            defaultSeason: spec.defaultSeason,
            ...(spec.minSeason !== undefined ? { minSeason: spec.minSeason } : {}),
            ...(spec.maxSeason !== undefined ? { maxSeason: spec.maxSeason } : {}),
          })
        );

    const { rows, metadata } = await fetchAndParse<T>(spec.url(format), format, {
      ...options,
      ...(filterSet
        ? { filterColumn: spec.seasonColumn ?? 'season', filterValues: filterSet }
        : {}),
    });

    const out = spec.transform ? spec.transform(rows) : rows;
    if (out !== rows) {
      copyMetadata(rows, out);
    } else {
      attachMetadata(out, metadata);
    }
    return Ok(out);
  } catch (error) {
    return Err(toNflReadError(error));
  }
}

export interface PerSeasonLoaderSpec<T> {
  seasons: SeasonInput | undefined;
  minSeason: number;
  maxSeason: number;
  defaultSeason?: number;
  allMaxSeason?: number;
  defaultFormat?: DataFileFormat;
  url: (season: Season, format: DataFileFormat) => string;
  options?: LoadOptions<T>;
  transform?: (rows: T[]) => T[];
}

export async function loadPerSeason<T>(
  spec: PerSeasonLoaderSpec<T>
): Promise<Result<T[], NflReadError>> {
  const options = spec.options ?? {};
  const format = options.format ?? spec.defaultFormat ?? 'parquet';

  try {
    assertValidFormat(format);
    const seasonsToLoad = resolveSeasonList(spec.seasons, {
      minSeason: spec.minSeason,
      maxSeason: spec.maxSeason,
      defaultSeason: spec.defaultSeason ?? spec.maxSeason,
      ...(spec.allMaxSeason !== undefined ? { allMaxSeason: spec.allMaxSeason } : {}),
    });

    const concurrency = getConfig().http.concurrency;
    const assets = await mapWithConcurrency(seasonsToLoad, concurrency, (season) =>
      fetchAndParse<T>(spec.url(season, format), format, options)
    );

    const combined = concatSeasons(assets.map((a) => a.rows));
    const lastMeta = assets[assets.length - 1]?.metadata;
    attachMetadata(combined, lastMeta);
    const out = spec.transform ? spec.transform(combined) : combined;
    if (out !== combined) {
      copyMetadata(combined, out);
    }
    return Ok(out);
  } catch (error) {
    return Err(toNflReadError(error));
  }
}
