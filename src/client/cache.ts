import { ConfigManager, getConfig } from '../config/manager.js';
import { logMessage } from '../utils/logger.js';

interface MemoryEntry {
  data: ArrayBuffer;
  cachedAt: number;
  ttl: number;
  byteLength: number;
}

const CACHE_FILE_RE = /^[0-9a-f]{32}\.(?:parquet|csv(?:\.gz)?)$/;

export class MemoryByteCache {
  private readonly entries = new Map<string, MemoryEntry>();
  private totalBytes = 0;
  private maxEntries: number;
  private maxBytes: number;

  constructor(maxEntries = 100, maxBytes = 128 * 1024 * 1024) {
    this.maxEntries = Math.max(0, maxEntries);
    this.maxBytes = Math.max(0, maxBytes);
  }

  configure(maxEntries: number, maxBytes: number): void {
    this.maxEntries = Math.max(0, maxEntries);
    this.maxBytes = Math.max(0, maxBytes);
    this.evictToFit(0, 0);
  }

  get(key: string, maxAgeMs?: number): ArrayBuffer | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;

    const age = Date.now() - entry.cachedAt;
    if (age >= entry.ttl) {
      this.entries.delete(key);
      this.totalBytes -= entry.byteLength;
      return undefined;
    }
    if (maxAgeMs !== undefined && age >= maxAgeMs) {
      return undefined;
    }

    this.touch(key, entry);
    return entry.data;
  }

  delete(key: string): void {
    const existing = this.entries.get(key);
    if (!existing) return;
    this.entries.delete(key);
    this.totalBytes -= existing.byteLength;
  }

  private touch(key: string, entry: MemoryEntry): void {
    this.entries.delete(key);
    this.entries.set(key, entry);
  }

  set(key: string, data: ArrayBuffer, ttl: number, cachedAt = Date.now()): void {
    const byteLength = data.byteLength;
    if (this.maxEntries === 0 || byteLength > this.maxBytes || Date.now() - cachedAt >= ttl) {
      return;
    }

    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.totalBytes -= existing.byteLength;
    }

    this.evictToFit(1, byteLength);

    this.entries.set(key, {
      data,
      cachedAt,
      ttl,
      byteLength,
    });
    this.totalBytes += byteLength;
  }

  clear(): void {
    this.entries.clear();
    this.totalBytes = 0;
  }

  stats(): { size: number; maxSize: number; totalBytes: number; maxBytes: number } {
    return {
      size: this.entries.size,
      maxSize: this.maxEntries,
      totalBytes: this.totalBytes,
      maxBytes: this.maxBytes,
    };
  }

  private evictToFit(incomingEntries: number, incomingBytes: number): void {
    while (
      this.entries.size > 0 &&
      (this.entries.size + incomingEntries > this.maxEntries ||
        this.totalBytes + incomingBytes > this.maxBytes)
    ) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      if (oldest) this.totalBytes -= oldest.byteLength;
    }
  }
}

function extensionFromUrl(url: string): string {
  const clean = url.split('?')[0]?.toLowerCase() ?? '';
  if (clean.endsWith('.csv.gz')) return 'csv.gz';
  if (clean.endsWith('.csv')) return 'csv';
  return 'parquet';
}

async function resolveNodeCacheDir(configuredDir?: string): Promise<string> {
  const [os, path] = await Promise.all([import('node:os'), import('node:path')]);
  if (configuredDir) {
    if (configuredDir === '~') return os.homedir();
    if (configuredDir.startsWith('~/') || configuredDir.startsWith('~\\')) {
      return path.join(os.homedir(), configuredDir.slice(2));
    }
    return configuredDir;
  }
  const xdg = typeof process !== 'undefined' ? process.env['XDG_CACHE_HOME'] : undefined;
  const base = xdg && xdg.length > 0 ? xdg : path.join(os.homedir(), '.cache');
  return path.join(base, 'nflreadts');
}

async function filesystemCachePath(url: string, configuredDir?: string): Promise<string> {
  const [crypto, path, dir] = await Promise.all([
    import('node:crypto'),
    import('node:path'),
    resolveNodeCacheDir(configuredDir),
  ]);
  const hash = crypto.createHash('md5').update(url).digest('hex');
  return path.join(dir, `${hash}.${extensionFromUrl(url)}`);
}

async function readFilesystemCache(
  url: string,
  ttl: number,
  configuredDir?: string
): Promise<{ data: ArrayBuffer; cachedAt: number } | undefined> {
  try {
    const [fs, filePath] = await Promise.all([
      import('node:fs/promises'),
      filesystemCachePath(url, configuredDir),
    ]);
    let stat;
    try {
      stat = await fs.stat(filePath);
    } catch {
      return undefined;
    }
    const age = Date.now() - stat.mtimeMs;
    if (age >= ttl) {
      if (age >= Math.max(ttl, getConfig().cache.ttl)) {
        await fs.unlink(filePath).catch(() => undefined);
      }
      return undefined;
    }
    const buf = await fs.readFile(filePath);
    return {
      data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      cachedAt: stat.mtimeMs,
    };
  } catch (error) {
    logMessage('warn', `Failed to read cache file for ${url}`, error);
    return undefined;
  }
}

async function writeFilesystemCache(
  url: string,
  data: ArrayBuffer,
  configuredDir?: string
): Promise<void> {
  try {
    const [fs, path, filePath] = await Promise.all([
      import('node:fs/promises'),
      import('node:path'),
      filesystemCachePath(url, configuredDir),
    ]);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
    try {
      await fs.writeFile(tmpPath, new Uint8Array(data));
      await fs.rename(tmpPath, filePath);
    } catch (writeErr) {
      await fs.unlink(tmpPath).catch(() => undefined);
      throw writeErr;
    }
  } catch (error) {
    logMessage('warn', `Failed to write cache file for ${url}`, error);
  }
}

async function clearFilesystemCache(configuredDir?: string): Promise<void> {
  try {
    const [fs, path, dir] = await Promise.all([
      import('node:fs/promises'),
      import('node:path'),
      resolveNodeCacheDir(configuredDir),
    ]);
    let entries: string[];
    try {
      entries = await fs.readdir(dir);
    } catch {
      return;
    }
    await Promise.all(
      entries
        .filter((name) => CACHE_FILE_RE.test(name))
        .map((name) => fs.unlink(path.join(dir, name)).catch(() => undefined))
    );
  } catch (error) {
    logMessage('warn', 'Failed to clear filesystem cache', error);
  }
}

export function isFilesystemCacheEnabled(): boolean {
  const { storage } = getConfig().cache;
  return (
    (storage === 'filesystem' || storage === 'persistent') &&
    typeof process !== 'undefined' &&
    Boolean(process.versions?.node)
  );
}

const memoryCache = new MemoryByteCache();

ConfigManager.subscribe((config) => {
  memoryCache.configure(config.cache.maxSize, config.cache.maxBytes);
});

export function getMemoryCachedBytes(url: string, maxAgeMs?: number): ArrayBuffer | undefined {
  return memoryCache.get(url, maxAgeMs);
}

export async function getDiskCachedBytes(
  url: string,
  ttl: number
): Promise<ArrayBuffer | undefined> {
  if (!isFilesystemCacheEnabled()) return undefined;
  const { cacheDir } = getConfig().cache;
  const disk = await readFilesystemCache(url, ttl, cacheDir);
  if (disk !== undefined) {
    memoryCache.set(url, disk.data, ttl, disk.cachedAt);
    return disk.data;
  }
  return undefined;
}

export async function evictCachedBytes(url: string): Promise<void> {
  memoryCache.delete(url);
  if (isFilesystemCacheEnabled()) {
    try {
      const [fs, filePath] = await Promise.all([
        import('node:fs/promises'),
        filesystemCachePath(url, getConfig().cache.cacheDir),
      ]);
      await fs.unlink(filePath).catch(() => undefined);
    } catch (error) {
      logMessage('warn', `Failed to evict cache file for ${url}`, error);
    }
  }
}

export async function setCachedBytes(url: string, data: ArrayBuffer, ttl: number): Promise<void> {
  memoryCache.set(url, data, ttl);
  if (isFilesystemCacheEnabled()) {
    const { cacheDir } = getConfig().cache;
    await writeFilesystemCache(url, data, cacheDir);
  }
}

export function getMemoryCacheStats(): {
  size: number;
  maxSize: number;
  totalBytes: number;
  maxBytes: number;
} {
  return memoryCache.stats();
}

/**
 * Clears all cached nflverse downloads from memory and (when enabled) the filesystem cache.
 */
export async function clearCache(): Promise<void> {
  memoryCache.clear();
  if (isFilesystemCacheEnabled()) {
    await clearFilesystemCache(getConfig().cache.cacheDir);
  }
}
