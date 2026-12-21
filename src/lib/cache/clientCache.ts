interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const DEFAULT_STALE_TIME_MS = 5 * 60 * 1000; // 5 minutes

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function makeKey(userId: string, resource: string): string {
  return `${userId}:${resource}`;
}

export function getCachedEntry<T>(
  userId: string,
  resource: string,
  staleTimeMs: number = DEFAULT_STALE_TIME_MS
): { data: T; isStale: boolean } | null {
  if (!userId) return null;
  const entry = memoryCache.get(makeKey(userId, resource)) as
    | CacheEntry<T>
    | undefined;
  if (!entry) return null;
  const isStale = Date.now() - entry.updatedAt > staleTimeMs;
  return { data: entry.data, isStale };
}

export function setCachedEntry<T>(
  userId: string,
  resource: string,
  data: T
): void {
  if (!userId) return;
  memoryCache.set(makeKey(userId, resource), {
    data,
    updatedAt: Date.now(),
  });
}

/**
 * Deduplicates simultaneous in-flight requests for the same (userId, resource)
 * and stores only successful results in memory.
 */
export function fetchWithCache<T>(
  userId: string,
  resource: string,
  fetcher: () => Promise<T>,
  options: { staleTimeMs?: number; forceRefresh?: boolean } = {}
): Promise<T> {
  const staleTimeMs = options.staleTimeMs ?? DEFAULT_STALE_TIME_MS;
  const key = makeKey(userId, resource);

  if (!options.forceRefresh) {
    const cached = getCachedEntry<T>(userId, resource, staleTimeMs);
    if (cached && !cached.isStale) {
      return Promise.resolve(cached.data);
    }
  }

  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = fetcher()
    .then((data) => {
      setCachedEntry(userId, resource, data);
      return data;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

export function invalidateUserCache(userId: string, resourcePrefix?: string): void {
  if (!userId) return;
  const prefix = resourcePrefix
    ? `${userId}:${resourcePrefix}`
    : `${userId}:`;
  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

export function clearAllClientCache(): void {
  memoryCache.clear();
  inFlightRequests.clear();
}
