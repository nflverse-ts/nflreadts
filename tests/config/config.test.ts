import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ConfigManager,
  DEFAULT_CONFIG,
  configure,
  detectEnvironment,
  getConfig,
  getEnvironmentDefaults,
  loadConfigFromEnv,
} from '../../src/config/index.js';
import { logMessage } from '../../src/utils/logger.js';

describe('configuration', () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    ConfigManager.reset();
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('NFLREADTS_')) {
        delete process.env[key];
      }
    }
  });

  afterEach(() => {
    ConfigManager.reset();
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('NFLREADTS_')) {
        delete process.env[key];
      }
    }
    Object.assign(process.env, savedEnv);
  });

  it('detects Node environment and provides browser-specific cache overrides', () => {
    expect(detectEnvironment()).toBe('node');
    expect(getEnvironmentDefaults('node')).toEqual({});
    expect(getEnvironmentDefaults('browser').cache?.maxSize).toBe(50);
    expect(DEFAULT_CONFIG.cache.ttl).toBe(86_400_000);
    expect(DEFAULT_CONFIG.http.retries).toBe(2);
  });

  it('reads NFLREADTS_* environment variables automatically on initialization', () => {
    process.env['NFLREADTS_HTTP_TIMEOUT'] = '12000';
    process.env['NFLREADTS_HTTP_RETRIES'] = '4';
    process.env['NFLREADTS_HTTP_RETRY_DELAY'] = '250';
    process.env['NFLREADTS_HTTP_CONCURRENCY'] = '3';
    process.env['NFLREADTS_HTTP_USER_AGENT'] = 'custom-agent/1.0';
    process.env['NFLREADTS_CACHE_ENABLED'] = 'false';
    process.env['NFLREADTS_CACHE_TTL'] = '5000';
    process.env['NFLREADTS_CACHE_MAX_SIZE'] = '25';
    process.env['NFLREADTS_CACHE_MAX_BYTES'] = '1048576';
    process.env['NFLREADTS_CACHE_STORAGE'] = 'filesystem';
    process.env['NFLREADTS_CACHE_DIR'] = '~/my-nfl-cache';
    process.env['NFLREADTS_DATA_SOURCE_BASE_URL'] = 'https://mirror.example.com';
    process.env['NFLREADTS_LOGGING_DEBUG'] = 'true';
    process.env['NFLREADTS_LOGGING_LEVEL'] = 'info';

    const envCfg = loadConfigFromEnv();
    expect(envCfg.http?.timeout).toBe(12_000);
    expect(envCfg.cache?.storage).toBe('filesystem');
    expect(envCfg.cache?.cacheDir).toBe('~/my-nfl-cache');

    const active = getConfig();
    expect(active.http.timeout).toBe(12_000);
    expect(active.http.retries).toBe(4);
    expect(active.http.concurrency).toBe(3);
    expect(active.cache.enabled).toBe(false);
    expect(active.cache.maxBytes).toBe(1_048_576);
    expect(active.dataSources.baseUrl).toBe('https://mirror.example.com');
    expect(active.logging.debug).toBe(true);
    expect(active.logging.level).toBe('info');
  });

  it('merges partial configure() updates and routes logs live to updated custom logger', () => {
    const spy = vi.fn();
    configure({ http: { timeout: 9_000, headers: { 'X-Test': '1' } } });
    expect(getConfig().http.timeout).toBe(9_000);
    expect(getConfig().http.headers).toEqual({ 'X-Test': '1' });

    // Logger reads live config even when configured after initial access
    configure({ logging: { debug: true, level: 'warn', logger: spy } });
    logMessage('debug', 'hello', { a: 1 });
    expect(spy).toHaveBeenCalledWith('debug', 'hello', { a: 1 });

    spy.mockClear();
    configure({ logging: { debug: false, level: 'error' } });
    logMessage('warn', 'filtered');
    expect(spy).not.toHaveBeenCalled();
    logMessage('error', 'kept');
    expect(spy).toHaveBeenCalledWith('error', 'kept');
  });
});
