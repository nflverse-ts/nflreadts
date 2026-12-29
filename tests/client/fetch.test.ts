import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearCache } from '../../src/client/cache.js';
import { fetchAssetBytes, maybeDecompressGzip } from '../../src/client/fetch.js';
import { ConfigManager, configure } from '../../src/config/manager.js';
import {
  DataNotFoundError,
  NetworkError,
  RequestAbortedError,
  TimeoutError,
} from '../../src/types/error.js';

function bytesOf(text: string): ArrayBuffer {
  const u8 = new TextEncoder().encode(text);
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
}

describe('fetchAssetBytes', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    ConfigManager.reset();
    await clearCache();
    configure({ http: { retries: 2, retryDelay: 0, timeout: 5_000 }, cache: { enabled: true } });
  });

  afterEach(async () => {
    globalThis.fetch = originalFetch;
    await clearCache();
    ConfigManager.reset();
  });

  it('retries transient 404 and 503 responses and succeeds when a later attempt returns 200', async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(() => {
      calls++;
      if (calls === 1) return Promise.resolve(new Response('Not Found', { status: 404 }));
      if (calls === 2) return Promise.resolve(new Response('Busy', { status: 503 }));
      return Promise.resolve(new Response(bytesOf('ok'), { status: 200 }));
    });

    const data = await fetchAssetBytes('https://example.com/transient.csv');
    expect(new TextDecoder().decode(data)).toBe('ok');
    expect(calls).toBe(3);
  });

  it('throws DataNotFoundError after exhausting 404 retries and does not cache failures', async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(() => {
      calls++;
      return Promise.resolve(new Response('Missing', { status: 404 }));
    });

    await expect(fetchAssetBytes('https://example.com/missing.parquet')).rejects.toBeInstanceOf(
      DataNotFoundError
    );
    expect(calls).toBe(3);

    // Second call must hit network again (failures are never cached)
    await expect(fetchAssetBytes('https://example.com/missing.parquet')).rejects.toBeInstanceOf(
      DataNotFoundError
    );
    expect(calls).toBe(6);
  });

  it('does not retry non-transient 400 errors and throws NetworkError', async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(() => {
      calls++;
      return Promise.resolve(new Response('Bad Request', { status: 400 }));
    });

    await expect(fetchAssetBytes('https://example.com/bad.csv')).rejects.toBeInstanceOf(
      NetworkError
    );
    expect(calls).toBe(1);
  });

  it('caches successful responses across calls and respects forceRefresh', async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(() => {
      calls++;
      return Promise.resolve(new Response(bytesOf(`v${calls}`), { status: 200 }));
    });

    const first = await fetchAssetBytes('https://example.com/cached.csv');
    const second = await fetchAssetBytes('https://example.com/cached.csv');
    expect(new TextDecoder().decode(first)).toBe('v1');
    expect(new TextDecoder().decode(second)).toBe('v1');
    expect(calls).toBe(1);

    const refreshed = await fetchAssetBytes('https://example.com/cached.csv', {
      forceRefresh: true,
    });
    expect(new TextDecoder().decode(refreshed)).toBe('v2');
    expect(calls).toBe(2);
  });

  it('coalesces concurrent requests and isolates per-caller AbortSignals', async () => {
    let calls = 0;
    let resolveFetch!: (res: Response) => void;
    globalThis.fetch = vi.fn(
      (_url, init) =>
        new Promise<Response>((resolve, reject) => {
          calls++;
          resolveFetch = resolve;
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError'))
          );
        })
    );

    const ac1 = new AbortController();
    const ac2 = new AbortController();
    const p1 = fetchAssetBytes('https://example.com/shared.parquet', { signal: ac1.signal });
    const p2 = fetchAssetBytes('https://example.com/shared.parquet', { signal: ac2.signal });

    expect(calls).toBe(1);
    ac1.abort();
    await expect(p1).rejects.toBeInstanceOf(RequestAbortedError);

    // Second waiter is unaffected and resolves when fetch finishes
    resolveFetch(new Response(bytesOf('shared-data'), { status: 200 }));
    const data = await p2;
    expect(new TextDecoder().decode(data)).toBe('shared-data');
  });

  it('evicts in-flight entry immediately when sole waiter aborts so a follow-up request succeeds', async () => {
    let calls = 0;
    globalThis.fetch = vi.fn(
      (_url, init) =>
        new Promise<Response>((resolve, reject) => {
          calls++;
          if (calls === 1) {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError'))
            );
            return;
          }
          resolve(new Response(bytesOf('fresh-data'), { status: 200 }));
        })
    );

    const ac = new AbortController();
    const first = fetchAssetBytes('https://example.com/rerequest.parquet', { signal: ac.signal });
    ac.abort();
    const second = fetchAssetBytes('https://example.com/rerequest.parquet');

    await expect(first).rejects.toBeInstanceOf(RequestAbortedError);
    expect(new TextDecoder().decode(await second)).toBe('fresh-data');
    expect(calls).toBe(2);
  });

  it('respects shorter per-call cacheTtl on memory hits', async () => {
    vi.useFakeTimers();
    try {
      let calls = 0;
      globalThis.fetch = vi.fn(() => {
        calls++;
        return Promise.resolve(new Response(bytesOf(`v${calls}`), { status: 200 }));
      });

      const first = await fetchAssetBytes('https://example.com/ttl.csv', { cacheTtl: 60_000 });
      expect(new TextDecoder().decode(first)).toBe('v1');

      vi.advanceTimersByTime(5_000);
      const staleForCaller = await fetchAssetBytes('https://example.com/ttl.csv', {
        cacheTtl: 1_000,
      });
      expect(new TextDecoder().decode(staleForCaller)).toBe('v2');
      expect(calls).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('uses an idle timeout that resets on body chunks and times out only when stalled', async () => {
    configure({ http: { retries: 0, retryDelay: 0, timeout: 40 } });
    const encoder = new TextEncoder();

    globalThis.fetch = vi.fn(() => {
      let count = 0;
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          return new Promise<void>((resolve) => {
            setTimeout(() => {
              if (count < 4) {
                controller.enqueue(encoder.encode(`chunk${count++}-`));
              } else {
                controller.close();
              }
              resolve();
            }, 20);
          });
        },
      });
      return Promise.resolve(new Response(stream, { status: 200 }));
    });

    const slowSteady = await fetchAssetBytes('https://example.com/steady.csv', { cache: false });
    expect(new TextDecoder().decode(slowSteady)).toBe('chunk0-chunk1-chunk2-chunk3-');

    globalThis.fetch = vi.fn(() => {
      const stalled = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('partial'));
        },
      });
      return Promise.resolve(new Response(stalled, { status: 200 }));
    });

    await expect(
      fetchAssetBytes('https://example.com/stalled.csv', { cache: false })
    ).rejects.toBeInstanceOf(TimeoutError);
  });

  it('throws TimeoutError when every attempt exceeds timeout', async () => {
    configure({ http: { retries: 1, retryDelay: 0, timeout: 15 } });
    globalThis.fetch = vi.fn(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError'))
          );
        })
    );

    await expect(fetchAssetBytes('https://example.com/slow.parquet')).rejects.toBeInstanceOf(
      TimeoutError
    );
  });

  it('decompresses gzipped payloads and leaves plain payloads untouched', async () => {
    const plain = bytesOf('a,b\n1,2\n');
    const untouched = await maybeDecompressGzip(plain);
    expect(new TextDecoder().decode(untouched)).toBe('a,b\n1,2\n');

    const gzBuf = gzipSync(Buffer.from('a,b\n1,2\n'));
    const gzAb = gzBuf.buffer.slice(gzBuf.byteOffset, gzBuf.byteOffset + gzBuf.byteLength);
    const decoded = await maybeDecompressGzip(gzAb);
    expect(new TextDecoder().decode(decoded)).toBe('a,b\n1,2\n');
  });
});
