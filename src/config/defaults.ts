import { version } from '../version.js';

import type { Environment, NflReadConfig, PartialNflReadConfig } from './types.js';

const ONE_DAY_MS = 86_400_000;
const MB = 1024 * 1024;

export function detectEnvironment(): Environment {
  if (typeof process !== 'undefined' && Boolean(process.versions?.node)) {
    return 'node';
  }
  if ('window' in globalThis && 'document' in globalThis) {
    return 'browser';
  }
  return 'unknown';
}

export const DEFAULT_CONFIG: NflReadConfig = {
  http: {
    timeout: 30_000,
    retries: 2,
    retryDelay: 1_000,
    concurrency: 6,
    userAgent: `nflreadts/${version}`,
    headers: {},
  },
  cache: {
    enabled: true,
    ttl: ONE_DAY_MS,
    maxSize: 100,
    maxBytes: 128 * MB,
    storage: 'memory',
  },
  dataSources: {
    baseUrl: 'https://github.com/nflverse/nflverse-data/releases/download',
  },
  logging: {
    debug: false,
    level: 'warn',
  },
};

export function getEnvironmentDefaults(env: Environment): PartialNflReadConfig {
  if (env === 'browser') {
    return {
      cache: {
        maxSize: 50,
        maxBytes: 32 * MB,
        ttl: 1_800_000,
        storage: 'memory',
      },
    };
  }
  return {};
}
