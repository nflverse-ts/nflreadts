import { getConfig } from '../config/manager.js';
import {
  DataNotFoundError,
  NetworkError,
  RequestAbortedError,
  TimeoutError,
} from '../types/error.js';
import { logMessage } from '../utils/logger.js';
import {
  getDiskCachedBytes,
  getMemoryCachedBytes,
  isFilesystemCacheEnabled,
  setCachedBytes,
} from './cache.js';

const TRANSIENT_STATUS_CODES = new Set([404, 408, 429, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 60_000;

export interface FetchAssetOptions {
  signal?: AbortSignal;
  cache?: boolean;
  cacheTtl?: number;
  forceRefresh?: boolean;
}

interface InFlightRequest {
  promise: Promise<ArrayBuffer>;
  controller: AbortController;
  waiters: number;
}

const inFlight = new Map<string, InFlightRequest>();

function computeRetryDelayMs(
  response: Response | undefined,
  attempt: number,
  baseDelayMs: number
): number {
  if (response) {
    const retryAfter = response.headers.get('retry-after')?.trim();
    if (retryAfter && /^\d+$/.test(retryAfter)) {
      return Math.min(Number(retryAfter) * 1_000, MAX_RETRY_DELAY_MS);
    }
  }
  if (baseDelayMs <= 0) return 0;
  const maxDelay = Math.min(baseDelayMs * 2 ** (attempt - 1), MAX_RETRY_DELAY_MS);
  const jitter = 0.5 + Math.random() * 0.5;
  return Math.min(Math.round(maxDelay * jitter), MAX_RETRY_DELAY_MS);
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function readResponseBytes(
  response: Response,
  signal: AbortSignal,
  onActivity: () => void
): Promise<ArrayBuffer> {
  if (!response.body) {
    return response.arrayBuffer();
  }

  const reader = response.body.getReader();
  const onAbort = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', onAbort, { once: true });

  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      if (done) break;
      if (value && value.byteLength > 0) {
        onActivity();
        chunks.push(value);
        totalLength += value.byteLength;
      }
    }
  } finally {
    signal.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }

  if (chunks.length === 0) return new ArrayBuffer(0);
  if (chunks.length === 1) {
    const only = chunks[0]!;
    if (
      only.buffer instanceof ArrayBuffer &&
      only.byteOffset === 0 &&
      only.byteLength === only.buffer.byteLength
    ) {
      return only.buffer;
    }
    const copy = new Uint8Array(only.byteLength);
    copy.set(only);
    return copy.buffer;
  }

  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out.buffer;
}

async function fetchWithRetries(url: string, sharedSignal: AbortSignal): Promise<ArrayBuffer> {
  const { http } = getConfig();
  const maxTries = 1 + Math.max(0, Math.floor(http.retries));
  const headers: Record<string, string> = {
    'User-Agent': http.userAgent,
    Accept: 'application/octet-stream, text/csv, */*',
    ...http.headers,
  };

  for (let attempt = 1; attempt <= maxTries; attempt++) {
    if (sharedSignal.aborted) {
      throw new RequestAbortedError(`Request aborted: ${url}`, { url });
    }

    const attemptController = new AbortController();
    let timedOut = false;
    let lastActivity = Date.now();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const onSharedAbort = () => attemptController.abort();
    sharedSignal.addEventListener('abort', onSharedAbort, { once: true });

    const scheduleIdleCheck = (delay: number): void => {
      timeoutId = setTimeout(() => {
        const elapsed = Date.now() - lastActivity;
        if (elapsed >= http.timeout) {
          timedOut = true;
          attemptController.abort();
        } else {
          scheduleIdleCheck(http.timeout - elapsed);
        }
      }, delay);
    };

    if (http.timeout > 0) {
      scheduleIdleCheck(http.timeout);
    }

    try {
      logMessage('debug', `Fetching ${url} (attempt ${attempt}/${maxTries})`);
      const response = await fetch(url, { headers, signal: attemptController.signal });

      if (response.ok) {
        lastActivity = Date.now();
        if (http.timeout <= 0) {
          return await response.arrayBuffer();
        }
        return await readResponseBytes(response, attemptController.signal, () => {
          lastActivity = Date.now();
        });
      }

      const status = response.status;
      const delayMs = computeRetryDelayMs(response, attempt, http.retryDelay);
      void response.body?.cancel().catch(() => undefined);

      if (attempt < maxTries && TRANSIENT_STATUS_CODES.has(status)) {
        logMessage('debug', `Transient HTTP ${status} for ${url}, retrying in ${delayMs}ms`);
        await sleep(delayMs, sharedSignal);
        continue;
      }

      if (status === 404) {
        throw new DataNotFoundError(`Data not found at ${url}`, { url, status, attempts: attempt });
      }
      throw new NetworkError(`HTTP ${status} fetching ${url}`, { url, status, attempts: attempt });
    } catch (error) {
      if (
        error instanceof DataNotFoundError ||
        error instanceof NetworkError ||
        error instanceof RequestAbortedError ||
        error instanceof TimeoutError
      ) {
        throw error;
      }

      if (sharedSignal.aborted) {
        throw new RequestAbortedError(`Request aborted: ${url}`, { url });
      }

      if (attempt < maxTries) {
        const delayMs = computeRetryDelayMs(undefined, attempt, http.retryDelay);
        logMessage(
          'debug',
          `${timedOut ? 'Timeout' : 'Network error'} fetching ${url}, retrying in ${delayMs}ms`
        );
        await sleep(delayMs, sharedSignal);
        continue;
      }

      if (timedOut) {
        throw new TimeoutError(`Request timed out after ${http.timeout}ms: ${url}`, {
          url,
          timeout: http.timeout,
          attempts: attempt,
        });
      }

      const cause = error instanceof Error ? error : undefined;
      throw new NetworkError(
        `Network request failed for ${url}: ${cause?.message ?? String(error)}`,
        { url, attempts: attempt },
        cause
      );
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      sharedSignal.removeEventListener('abort', onSharedAbort);
    }
  }

  throw new NetworkError(`Failed to fetch ${url}`, { url });
}

function awaitWithCallerAbort(
  entry: InFlightRequest,
  url: string,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  if (!signal) {
    return entry.promise;
  }
  if (signal.aborted) {
    return Promise.reject(new RequestAbortedError(`Request aborted: ${url}`, { url }));
  }

  return new Promise<ArrayBuffer>((resolve, reject) => {
    const onAbort = () => {
      entry.waiters--;
      if (entry.waiters <= 0) {
        if (inFlight.get(url) === entry) {
          inFlight.delete(url);
        }
        entry.controller.abort();
      }
      reject(new RequestAbortedError(`Request aborted: ${url}`, { url }));
    };

    signal.addEventListener('abort', onAbort, { once: true });
    entry.promise.then(
      (data) => {
        signal.removeEventListener('abort', onAbort);
        resolve(data);
      },
      (err: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    );
  });
}

function getOrStartInFlight(
  url: string,
  useCache: boolean,
  cacheTtl: number,
  forceRefresh: boolean
): InFlightRequest {
  const existing = !forceRefresh ? inFlight.get(url) : undefined;
  if (existing) {
    existing.waiters++;
    return existing;
  }

  const controller = new AbortController();
  const resolveAsset = async (): Promise<ArrayBuffer> => {
    if (useCache && !forceRefresh && isFilesystemCacheEnabled()) {
      const disk = await getDiskCachedBytes(url, cacheTtl);
      if (disk !== undefined) {
        logMessage('debug', `Filesystem cache hit: ${url}`);
        return disk;
      }
    }
    const buffer = await fetchWithRetries(url, controller.signal);
    if (useCache) {
      await setCachedBytes(url, buffer, cacheTtl);
    }
    return buffer;
  };

  const promise = resolveAsset().finally(() => {
    if (inFlight.get(url)?.controller === controller) {
      inFlight.delete(url);
    }
  });

  const entry: InFlightRequest = { promise, controller, waiters: 1 };
  if (!forceRefresh) {
    inFlight.set(url, entry);
  }
  return entry;
}

export async function fetchAssetBytes(
  url: string,
  options: FetchAssetOptions = {}
): Promise<ArrayBuffer> {
  const config = getConfig();
  const useCache = options.cache ?? config.cache.enabled;
  const cacheTtl = options.cacheTtl ?? config.cache.ttl;
  const forceRefresh = options.forceRefresh ?? false;

  if (options.signal?.aborted) {
    throw new RequestAbortedError(`Request aborted: ${url}`, { url });
  }

  if (useCache && !forceRefresh) {
    const cached = getMemoryCachedBytes(url, cacheTtl);
    if (cached !== undefined) {
      logMessage('debug', `Cache hit: ${url}`);
      return cached;
    }
  }

  const entry = getOrStartInFlight(url, useCache, cacheTtl, forceRefresh);
  return awaitWithCallerAbort(entry, url, options.signal);
}

export async function maybeDecompressGzip(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return buffer;
  }
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
