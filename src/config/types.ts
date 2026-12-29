export interface HttpConfig {
  timeout: number;
  retries: number;
  retryDelay: number;
  concurrency: number;
  userAgent: string;
  headers: Record<string, string>;
}

export type CacheStorage = 'memory' | 'filesystem' | 'persistent';

export interface CacheConfig {
  enabled: boolean;
  ttl: number;
  maxSize: number;
  maxBytes: number;
  storage: CacheStorage;
  cacheDir?: string;
}

export interface DataSourceConfig {
  baseUrl: string;
}

export type LogLevelName = 'error' | 'warn' | 'info' | 'debug';

export interface LogConfig {
  debug: boolean;
  level: LogLevelName;
  logger?: (level: LogLevelName, message: string, ...args: unknown[]) => void;
}

export interface NflReadConfig {
  http: HttpConfig;
  cache: CacheConfig;
  dataSources: DataSourceConfig;
  logging: LogConfig;
}

export type PartialNflReadConfig = {
  http?: Partial<HttpConfig>;
  cache?: Partial<CacheConfig>;
  dataSources?: Partial<DataSourceConfig>;
  logging?: Partial<LogConfig>;
};

export type Environment = 'node' | 'browser' | 'unknown';
