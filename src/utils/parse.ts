import { parquetMetadata, parquetRead, parquetSchema } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';

import { InvalidDataError } from '../types/error.js';
import type { NflverseMetadata } from './metadata.js';

export interface ParseTableOptions {
  columns?: readonly string[];
  filterColumn?: string;
  filterValues?: ReadonlySet<unknown>;
}

export interface ParsedParquetResult<T> {
  rows: T[];
  metadata: NflverseMetadata;
}

type ColumnArray = ArrayLike<unknown>;

interface ColumnChunk {
  rowStart: number;
  data: ColumnArray;
}

type CompiledColumnarFactory = (
  cols: ColumnArray[],
  count: number,
  indices?: Int32Array
) => Record<string, unknown>[];

type CompiledRowBuilder = (values: unknown[]) => Record<string, unknown>;

const FACTORY_CACHE_MAX = 128;
const columnarFactoryCache = new Map<string, CompiledColumnarFactory>();
const rowBuilderCache = new Map<string, CompiledRowBuilder>();
let allowCodegen = true;

function compileSafeFactory<T>(body: string): T {
  // V8 only applies slack tracking and fast-mode hidden classes to fixed-property
  // constructors; plain loops incur ~2.3x slower CPU and ~6.7x heap, and object spread
  // is ~7.8x slower. Every column name is encoded via JSON.stringify into a single
  // valid ES2019+ string literal token before reaching Function.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  return (new Function(body) as () => T)();
}

function fallbackMaterialize(
  colNames: readonly string[],
  cols: ColumnArray[],
  count: number,
  indices?: Int32Array
): Record<string, unknown>[] {
  const nCols = colNames.length;
  const out = new Array<Record<string, unknown>>(count);
  for (let i = 0; i < count; i++) {
    const r = indices ? indices[i]! : i;
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < nCols; c++) {
      obj[colNames[c]!] = cols[c]![r];
    }
    out[i] = obj;
  }
  return out;
}

function getColumnarFactory(colNames: readonly string[]): CompiledColumnarFactory {
  if (!allowCodegen || colNames.length === 0) {
    return (cols, count, indices) => fallbackMaterialize(colNames, cols, count, indices);
  }

  const key = colNames.join('\0');
  const cached = columnarFactoryCache.get(key);
  if (cached) {
    columnarFactoryCache.delete(key);
    columnarFactoryCache.set(key, cached);
    return cached;
  }

  try {
    const decls = colNames.map((_, i) => `let c${i};`).join('');
    const sets = colNames.map((_, i) => `c${i}=cols[${i}];`).join('');
    const clears = colNames.map((_, i) => `c${i}=undefined;`).join('');
    const assigns = colNames.map((name, i) => `this[${JSON.stringify(name)}]=c${i}[r];`).join('');
    const factory = compileSafeFactory<CompiledColumnarFactory>(
      `${decls}function Row(r){${assigns}}Row.prototype=Object.prototype;return function(cols,count,indices){${sets}try{const out=new Array(count);if(indices){for(let i=0;i<count;i++)out[i]=new Row(indices[i]);}else{for(let r=0;r<count;r++)out[r]=new Row(r);}return out;}finally{${clears}}};`
    );

    if (columnarFactoryCache.size >= FACTORY_CACHE_MAX) {
      const oldest = columnarFactoryCache.keys().next().value;
      if (oldest !== undefined) columnarFactoryCache.delete(oldest);
    }
    columnarFactoryCache.set(key, factory);
    return factory;
  } catch {
    allowCodegen = false;
    return (cols, count, indices) => fallbackMaterialize(colNames, cols, count, indices);
  }
}

function getRowBuilder(colNames: readonly string[]): CompiledRowBuilder {
  if (!allowCodegen || colNames.length === 0) {
    return (values) => {
      const obj: Record<string, unknown> = {};
      for (let i = 0; i < colNames.length; i++) {
        obj[colNames[i]!] = values[i];
      }
      return obj;
    };
  }

  const key = colNames.join('\0');
  const cached = rowBuilderCache.get(key);
  if (cached) {
    rowBuilderCache.delete(key);
    rowBuilderCache.set(key, cached);
    return cached;
  }

  try {
    const assigns = colNames.map((name, i) => `this[${JSON.stringify(name)}]=v[${i}];`).join('');
    const builder = compileSafeFactory<CompiledRowBuilder>(
      `function Row(v){${assigns}}Row.prototype=Object.prototype;return function(v){return new Row(v);};`
    );

    if (rowBuilderCache.size >= FACTORY_CACHE_MAX) {
      const oldest = rowBuilderCache.keys().next().value;
      if (oldest !== undefined) rowBuilderCache.delete(oldest);
    }
    rowBuilderCache.set(key, builder);
    return builder;
  } catch {
    allowCodegen = false;
    return (values) => {
      const obj: Record<string, unknown> = {};
      for (let i = 0; i < colNames.length; i++) {
        obj[colNames[i]!] = values[i];
      }
      return obj;
    };
  }
}

function flattenColumnChunks(chunks: ColumnChunk[], totalRows: number): ColumnArray {
  if (chunks.length === 1 && chunks[0]!.rowStart === 0 && chunks[0]!.data.length === totalRows) {
    return chunks[0]!.data;
  }
  const out = new Array<unknown>(totalRows);
  for (const { rowStart, data } of chunks) {
    const len = data.length;
    for (let i = 0; i < len; i++) {
      out[rowStart + i] = data[i];
    }
  }
  return out;
}

function extractParquetMetadata(
  kv: readonly { key: string; value?: string }[] | undefined
): NflverseMetadata {
  if (!kv) return {};
  let nflverseType: string | undefined;
  let nflverseTimestamp: string | undefined;
  for (const entry of kv) {
    if (entry.key === 'nflverse_type' && entry.value !== undefined) {
      nflverseType = entry.value;
    } else if (entry.key === 'nflverse_timestamp' && entry.value !== undefined) {
      nflverseTimestamp = entry.value;
    }
  }
  return {
    ...(nflverseType !== undefined ? { nflverseType } : {}),
    ...(nflverseTimestamp !== undefined ? { nflverseTimestamp } : {}),
  };
}

function matchIndices(
  column: ColumnArray,
  totalRows: number,
  allowed: ReadonlySet<unknown>
): Int32Array {
  const hits: number[] = [];
  for (let r = 0; r < totalRows; r++) {
    if (allowed.has(column[r])) {
      hits.push(r);
    }
  }
  return Int32Array.from(hits);
}

export async function parseParquet<T = Record<string, unknown>>(
  buffer: ArrayBuffer,
  options: ParseTableOptions = {}
): Promise<ParsedParquetResult<T>> {
  try {
    const meta = parquetMetadata(buffer);
    const metadata = extractParquetMetadata(meta.key_value_metadata);
    const numRows = Number(meta.num_rows);

    if (numRows === 0) {
      return { rows: [], metadata };
    }

    const { columns, filterColumn, filterValues } = options;
    let readColumns: string[] | undefined;
    let dropFilterColumn = false;

    if (columns && columns.length > 0) {
      const availableCols = new Set(parquetSchema(meta).children.map((c) => c.element.name));
      const selectedCols: string[] = [];
      const seen = new Set<string>();
      for (const col of columns) {
        if (availableCols.has(col) && !seen.has(col)) {
          seen.add(col);
          selectedCols.push(col);
        }
      }
      readColumns = selectedCols;
      if (
        filterColumn &&
        filterValues &&
        availableCols.has(filterColumn) &&
        !seen.has(filterColumn)
      ) {
        readColumns = [...selectedCols, filterColumn];
        dropFilterColumn = true;
      }
      if (readColumns.length === 0) {
        const emptyRows = new Array<T>(numRows);
        for (let i = 0; i < numRows; i++) {
          emptyRows[i] = {} as T;
        }
        return { rows: emptyRows, metadata };
      }
    }

    const colOrder: string[] = [];
    const colChunks = new Map<string, ColumnChunk[]>();

    await parquetRead({
      file: buffer,
      metadata: meta,
      compressors,
      ...(readColumns ? { columns: readColumns } : {}),
      onChunk(chunk) {
        let list = colChunks.get(chunk.columnName);
        if (!list) {
          colOrder.push(chunk.columnName);
          list = [{ rowStart: chunk.rowStart, data: chunk.columnData }];
          colChunks.set(chunk.columnName, list);
        } else {
          list.push({ rowStart: chunk.rowStart, data: chunk.columnData });
        }
      },
    });

    const outputColNames = readColumns
      ? readColumns.filter((c) => colChunks.has(c) && !(dropFilterColumn && c === filterColumn))
      : colOrder;

    let indices: Int32Array | undefined;
    if (filterColumn && filterValues) {
      const filterChunks = colChunks.get(filterColumn);
      if (filterChunks) {
        const filterCol = flattenColumnChunks(filterChunks, numRows);
        indices = matchIndices(filterCol, numRows, filterValues);
        if (indices.length === 0) {
          return { rows: [], metadata };
        }
      }
    }

    const flatCols = outputColNames.map((name) =>
      flattenColumnChunks(colChunks.get(name)!, numRows)
    );
    const count = indices ? indices.length : numRows;
    const factory = getColumnarFactory(outputColNames);
    const rows = factory(flatCols, count, indices) as T[];

    return { rows, metadata };
  } catch (error) {
    throw new InvalidDataError(
      `Failed to parse Parquet data: ${error instanceof Error ? error.message : String(error)}`,
      { columns: options.columns },
      error instanceof Error ? error : undefined
    );
  }
}

function coerceCsvValue(raw: string): string | number | boolean | null {
  if (raw === '' || raw === 'NA' || raw === 'NULL' || raw === 'NaN') {
    return null;
  }
  if (raw === 'TRUE' || raw === 'true') return true;
  if (raw === 'FALSE' || raw === 'false') return false;

  const first = raw.charCodeAt(0);
  if ((first >= 48 && first <= 57) || first === 45 || first === 46) {
    const last = raw.charCodeAt(raw.length - 1);
    if (last <= 32) return raw;
    if (first === 48 && raw.length > 1 && raw.charCodeAt(1) !== 46) {
      return raw;
    }
    const num = Number(raw);
    if (Number.isFinite(num)) {
      return num;
    }
  }
  return raw;
}

const textDecoder = new TextDecoder();

export function parseCsv<T = Record<string, unknown>>(
  input: string | ArrayBuffer,
  options: ParseTableOptions = {}
): T[] {
  const text = typeof input === 'string' ? input : textDecoder.decode(input);
  const len = text.length;
  if (len === 0) return [];

  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  function readRow(out: string[]): boolean {
    out.length = 0;
    while (i < len) {
      const ch = text.charCodeAt(i);
      if (ch === 10 || ch === 13) {
        i++;
        continue;
      }
      break;
    }
    if (i >= len) return false;

    while (i < len) {
      const ch = text.charCodeAt(i);
      if (ch === 34) {
        i++;
        let start = i;
        let value = '';
        let closed = false;
        while (i < len) {
          const c = text.charCodeAt(i);
          if (c === 34) {
            if (i + 1 < len && text.charCodeAt(i + 1) === 34) {
              value += text.slice(start, i) + '"';
              i += 2;
              start = i;
            } else {
              value += text.slice(start, i);
              i++;
              closed = true;
              break;
            }
          } else {
            i++;
          }
        }
        if (!closed) {
          throw new InvalidDataError('CSV parse error: unclosed quoted field');
        }
        out.push(value);
        if (i < len && text.charCodeAt(i) === 44) {
          i++;
          if (i === len || text.charCodeAt(i) === 10 || text.charCodeAt(i) === 13) {
            out.push('');
          } else {
            continue;
          }
        }
        if (i < len && text.charCodeAt(i) === 13) i++;
        if (i < len && text.charCodeAt(i) === 10) i++;
        return true;
      } else {
        const start = i;
        while (i < len) {
          const c = text.charCodeAt(i);
          if (c === 44 || c === 10 || c === 13) break;
          i++;
        }
        out.push(text.slice(start, i));
        if (i < len && text.charCodeAt(i) === 44) {
          i++;
          if (i === len || text.charCodeAt(i) === 10 || text.charCodeAt(i) === 13) {
            out.push('');
          } else {
            continue;
          }
        }
        if (i < len && text.charCodeAt(i) === 13) i++;
        if (i < len && text.charCodeAt(i) === 10) i++;
        return true;
      }
    }
    return out.length > 0;
  }

  const headers: string[] = [];
  if (!readRow(headers) || headers.length === 0) return [];

  const { columns, filterColumn, filterValues } = options;
  const headerIndex = new Map<string, number>();
  for (let h = 0; h < headers.length; h++) {
    headerIndex.set(headers[h]!, h);
  }

  const outputNames =
    columns && columns.length > 0 ? columns.filter((c) => headerIndex.has(c)) : headers;
  const nOut = outputNames.length;
  const outputIndices = outputNames.map((name) => headerIndex.get(name)!);
  const filterIdx = filterColumn && filterValues ? headerIndex.get(filterColumn) : undefined;
  const isIdentity = nOut === headers.length && outputIndices.every((idx, pos) => idx === pos);

  const buildRow = getRowBuilder(outputNames);
  const rows: T[] = [];
  const fields: string[] = [];
  const coerced = new Array<unknown>(nOut);

  while (readRow(fields)) {
    if (fields.length === 1 && fields[0] === '') continue;

    if (filterIdx !== undefined && filterValues) {
      const rawFilter = filterIdx < fields.length ? fields[filterIdx]! : '';
      if (!filterValues.has(coerceCsvValue(rawFilter))) {
        continue;
      }
    }

    if (isIdentity) {
      for (let c = 0; c < nOut; c++) {
        coerced[c] = c < fields.length ? coerceCsvValue(fields[c]!) : null;
      }
    } else {
      for (let c = 0; c < nOut; c++) {
        const idx = outputIndices[c]!;
        coerced[c] = idx < fields.length ? coerceCsvValue(fields[idx]!) : null;
      }
    }
    rows.push(buildRow(coerced) as T);
  }

  return rows;
}
