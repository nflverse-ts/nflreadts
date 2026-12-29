import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearCache,
  getDiskCachedBytes,
  getMemoryCachedBytes,
  getMemoryCacheStats,
  MemoryByteCache,
  setCachedBytes,
} from '../../src/client/cache.js';
import { ConfigManager, configure } from '../../src/config/manager.js';

function buf(size: number, fill = 1): ArrayBuffer {
  const arr = new Uint8Array(size);
  arr.fill(fill);
  return arr.buffer;
}

describe('MemoryByteCache', () => {
  it('evicts least-recently-used entries by entry limit in O(1) order', () => {
    const cache = new MemoryByteCache(2, 1024);
    cache.set('a', buf(10, 1), 60_000);
    cache.set('b', buf(10, 2), 60_000);
    // Touch 'a' so 'b' becomes LRU
    expect(cache.get('a')).toBeDefined();
    cache.set('c', buf(10, 3), 60_000);

    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBeDefined();
    expect(cache.get('c')).toBeDefined();
    expect(cache.stats().size).toBe(2);
  });

  it('enforces maxBytes budget and skips entries larger than maxBytes', () => {
    const cache = new MemoryByteCache(10, 25);
    cache.set('a', buf(10), 60_000);
    cache.set('b', buf(10), 60_000);
    expect(cache.stats().totalBytes).toBe(20);

    cache.set('c', buf(10), 60_000);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.stats().totalBytes).toBe(20);

    cache.set('huge', buf(50), 60_000);
    expect(cache.get('huge')).toBeUndefined();
    expect(cache.stats().size).toBe(2);
  });

  it('expires entries once TTL elapses and updates limits on configure()', () => {
    vi.useFakeTimers();
    try {
      const cache = new MemoryByteCache(5, 100);
      cache.set('k1', buf(20), 1_000);
      cache.set('k2', buf(20), 5_000);

      vi.advanceTimersByTime(1_000);
      expect(cache.get('k1')).toBeUndefined();
      expect(cache.get('k2')).toBeDefined();
      expect(cache.get('k2', 500)).toBeUndefined();
      expect(cache.get('k2', 2_000)).toBeDefined();

      cache.set('k3', buf(20), 5_000);
      cache.configure(1, 25);
      expect(cache.stats().size).toBe(1);
      expect(cache.get('k3')).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Filesystem cache and clearCache()', () => {
  let dir: string;

  beforeEach(async () => {
    ConfigManager.reset();
    await clearCache();
    dir = await mkdtemp(join(tmpdir(), 'nflreadts-cache-'));
  });

  afterEach(async () => {
    await clearCache();
    ConfigManager.reset();
    await rm(dir, { recursive: true, force: true });
  });

  it('persists entries to disk, reads after memory clear, and clears only cache files', async () => {
    configure({ cache: { enabled: true, storage: 'filesystem', cacheDir: dir, ttl: 60_000 } });

    const unrelated = join(dir, 'keep-me.txt');
    await writeFile(unrelated, 'user file');

    const url = 'https://example.com/pbp/play_by_play_2025.parquet';
    const payload = buf(32, 7);
    await setCachedBytes(url, payload, 60_000);

    const files = await readdir(dir);
    const cacheFiles = files.filter((f) => /^[0-9a-f]{32}\.parquet$/.test(f));
    expect(cacheFiles).toHaveLength(1);

    // Backdate disk file by 40s, clear memory, promote from disk, and verify mtime age is preserved
    const cacheFilePath = join(dir, cacheFiles[0]!);
    const fortySecAgo = new Date(Date.now() - 40_000);
    await utimes(cacheFilePath, fortySecAgo, fortySecAgo);
    configure({ cache: { maxSize: 0 } });
    expect(getMemoryCacheStats().size).toBe(0);
    configure({ cache: { maxSize: 50 } });

    const restored = await getDiskCachedBytes(url, 60_000);
    expect(restored).toBeDefined();
    expect(new Uint8Array(restored!)[0]).toBe(7);
    expect(getMemoryCachedBytes(url, 30_000)).toBeUndefined();
    expect(getMemoryCachedBytes(url, 60_000)).toBeDefined();

    // Expire disk entry and verify miss + deletion
    const oldDate = new Date(Date.now() - 120_000);
    await utimes(cacheFilePath, oldDate, oldDate);
    configure({ cache: { maxSize: 0 } });
    configure({ cache: { maxSize: 50 } });
    expect(await getDiskCachedBytes(url, 60_000)).toBeUndefined();

    // Write another file, then clearCache() should keep unrelated files intact
    await setCachedBytes('https://example.com/a.csv', buf(8, 3), 60_000);
    await clearCache();
    expect(await readdir(dir)).toEqual(['keep-me.txt']);
  });
});
