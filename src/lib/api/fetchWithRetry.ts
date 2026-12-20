const TRANSIENT_STATUS_CODES = new Set([502, 503, 504]);
const DEFAULT_MAX_ATTEMPTS = 7;
const DEFAULT_BACKOFF_MS = [2000, 4000, 8000, 12000, 16000, 16000]; // 58s total backoff
const DEFAULT_MAX_TOTAL_WAIT_MS = 60_000;
const DEFAULT_SLOW_THRESHOLD_MS = 4000;

export interface FetchWithRetryOptions {
  /** Maximum total attempts including the initial request (default: 7). */
  maxAttempts?: number;
  /** Backoff delays in ms between retries (default: [2000, 4000, 8000, 12000, 16000, 16000]). */
  backoffMs?: number[];
  /** Maximum total elapsed wait time in ms before stopping retries (default: 60000). */
  maxTotalWaitMs?: number;
  /** Delay in ms before invoking onSlowRequest (default: 4000). */
  slowThresholdMs?: number;
  /** Called once if the request takes longer than slowThresholdMs. */
  onSlowRequest?: () => void;
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && err.name === "AbortError")
  );
}

function sleepWithSignal(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(
      signal.reason ?? new DOMException("The operation was aborted.", "AbortError")
    );
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(
        signal?.reason ?? new DOMException("The operation was aborted.", "AbortError")
      );
    };

    const cleanup = () => {
      signal?.removeEventListener("abort", onAbort);
    };

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Fetches a URL with bounded exponential backoff strictly for transient
 * Render Free cold-start failures (network errors, HTTP 502, 503, 504).
 *
 * Schedule (default): 2s -> 4s -> 8s -> 12s -> 16s -> 16s (58s total backoff,
 * capped at maxTotalWaitMs = 60s).
 *
 * - Normal successful requests return immediately on attempt 1.
 * - Never retries 4xx responses (400, 401, 403, 404, etc.).
 * - Respects AbortSignal cancellation immediately.
 */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init?: RequestInit,
  options: FetchWithRetryOptions = {}
): Promise<Response> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS);
  const backoffMs = options.backoffMs ?? DEFAULT_BACKOFF_MS;
  const maxTotalWaitMs = options.maxTotalWaitMs ?? DEFAULT_MAX_TOTAL_WAIT_MS;
  const slowThresholdMs = options.slowThresholdMs ?? DEFAULT_SLOW_THRESHOLD_MS;
  const signal = init?.signal ?? undefined;
  const startedAt = Date.now();

  let slowTimer: ReturnType<typeof setTimeout> | null = null;
  if (options.onSlowRequest) {
    slowTimer = setTimeout(() => {
      if (!signal?.aborted) {
        options.onSlowRequest?.();
      }
    }, slowThresholdMs);
  }

  try {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (signal?.aborted) {
        throw (
          signal.reason ??
          new DOMException("The operation was aborted.", "AbortError")
        );
      }

      try {
        const res = await fetch(input, init);
        if (!TRANSIENT_STATUS_CODES.has(res.status) || attempt === maxAttempts) {
          return res;
        }
        const elapsed = Date.now() - startedAt;
        const remaining = maxTotalWaitMs - elapsed;
        if (remaining <= 0) {
          return res;
        }
        const delay = Math.min(
          backoffMs[Math.min(attempt - 1, backoffMs.length - 1)] ?? 2000,
          remaining
        );
        await sleepWithSignal(delay, signal);
      } catch (err) {
        if (isAbortError(err) || signal?.aborted) {
          throw err;
        }
        lastError = err;
        if (attempt === maxAttempts) {
          throw err;
        }
        const elapsed = Date.now() - startedAt;
        const remaining = maxTotalWaitMs - elapsed;
        if (remaining <= 0) {
          throw err;
        }
        const delay = Math.min(
          backoffMs[Math.min(attempt - 1, backoffMs.length - 1)] ?? 2000,
          remaining
        );
        await sleepWithSignal(delay, signal);
      }
    }

    throw lastError ?? new Error("Request failed after retries.");
  } finally {
    if (slowTimer !== null) {
      clearTimeout(slowTimer);
    }
  }
}
