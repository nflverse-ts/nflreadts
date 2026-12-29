export type DataFileFormat = 'parquet' | 'csv';

export type ColumnKey<T> = T extends object ? keyof T & string : string;

export interface LoadOptions<T = Record<string, unknown>> {
  format?: DataFileFormat;
  columns?: readonly ColumnKey<T>[];
  cache?: boolean;
  cacheTtl?: number;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}

export interface NormalizeSeasonsOptions {
  minSeason?: number;
  maxSeason?: number;
  defaultSeason?: number;
}
