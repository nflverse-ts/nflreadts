import type { CacheStorage, LogLevelName, PartialNflReadConfig } from './types.js';

const VALID_LOG_LEVELS = new Set<string>(['error', 'warn', 'info', 'debug']);
const VALID_STORAGE = new Set<string>(['memory', 'filesystem', 'persistent']);

function readEnv(key: string): string | undefined {
  return typeof process !== 'undefined' ? process.env[key] : undefined;
}

function parseBoolEnv(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const lower = value.trim().toLowerCase();
  if (lower === 'true' || lower === '1' || lower === 'yes') return true;
  if (lower === 'false' || lower === '0' || lower === 'no') return false;
  return undefined;
}

function parseIntEnv(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

/**
 * Reads `NFLREADTS_*` environment variables in Node.js.
 * Does not read `.env` files from the working directory.
 */
export function loadConfigFromEnv(): PartialNflReadConfig {
  const config: PartialNflReadConfig = {};

  const timeout = parseIntEnv(readEnv('NFLREADTS_HTTP_TIMEOUT'));
  const retries = parseIntEnv(readEnv('NFLREADTS_HTTP_RETRIES'));
  const retryDelay = parseIntEnv(readEnv('NFLREADTS_HTTP_RETRY_DELAY'));
  const concurrency = parseIntEnv(readEnv('NFLREADTS_HTTP_CONCURRENCY'));
  const userAgent = readEnv('NFLREADTS_HTTP_USER_AGENT');

  if (
    timeout !== undefined ||
    retries !== undefined ||
    retryDelay !== undefined ||
    concurrency !== undefined ||
    userAgent !== undefined
  ) {
    config.http = {};
    if (timeout !== undefined) config.http.timeout = timeout;
    if (retries !== undefined) config.http.retries = retries;
    if (retryDelay !== undefined) config.http.retryDelay = retryDelay;
    if (concurrency !== undefined) config.http.concurrency = concurrency;
    if (userAgent !== undefined) config.http.userAgent = userAgent;
  }

  const cacheEnabled = parseBoolEnv(readEnv('NFLREADTS_CACHE_ENABLED'));
  const cacheTtl = parseIntEnv(readEnv('NFLREADTS_CACHE_TTL'));
  const cacheMaxSize = parseIntEnv(readEnv('NFLREADTS_CACHE_MAX_SIZE'));
  const cacheMaxBytes = parseIntEnv(readEnv('NFLREADTS_CACHE_MAX_BYTES'));
  const cacheStorage = readEnv('NFLREADTS_CACHE_STORAGE');
  const cacheDir = readEnv('NFLREADTS_CACHE_DIR');

  if (
    cacheEnabled !== undefined ||
    cacheTtl !== undefined ||
    cacheMaxSize !== undefined ||
    cacheMaxBytes !== undefined ||
    cacheStorage !== undefined ||
    cacheDir !== undefined
  ) {
    config.cache = {};
    if (cacheEnabled !== undefined) config.cache.enabled = cacheEnabled;
    if (cacheTtl !== undefined) config.cache.ttl = cacheTtl;
    if (cacheMaxSize !== undefined) config.cache.maxSize = cacheMaxSize;
    if (cacheMaxBytes !== undefined) config.cache.maxBytes = cacheMaxBytes;
    if (cacheStorage !== undefined && VALID_STORAGE.has(cacheStorage)) {
      config.cache.storage = cacheStorage as CacheStorage;
    }
    if (cacheDir !== undefined) config.cache.cacheDir = cacheDir;
  }

  const baseUrl = readEnv('NFLREADTS_DATA_SOURCE_BASE_URL');
  if (baseUrl !== undefined) {
    config.dataSources = { baseUrl };
  }

  const debug = parseBoolEnv(readEnv('NFLREADTS_LOGGING_DEBUG'));
  const level = readEnv('NFLREADTS_LOGGING_LEVEL');
  if (debug !== undefined || level !== undefined) {
    config.logging = {};
    if (debug !== undefined) config.logging.debug = debug;
    if (level !== undefined && VALID_LOG_LEVELS.has(level)) {
      config.logging.level = level as LogLevelName;
    }
  }

  return config;
}
