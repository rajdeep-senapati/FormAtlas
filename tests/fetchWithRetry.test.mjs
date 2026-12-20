import test from "node:test";
import assert from "node:assert/strict";
import { fetchWithRetry } from "../src/lib/api/fetchWithRetry.ts";

function makeResponse(status) {
  return new Response(JSON.stringify({ status }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("normal fast successful request returns immediately without retry", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return makeResponse(200);
  };
  try {
    const start = Date.now();
    const res = await fetchWithRetry("https://example.test/api");
    assert.equal(res.status, 200);
    assert.equal(calls, 1);
    assert.ok(Date.now() - start < 250);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("recovers from long cold-start sequence of 502/503/504 errors", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls <= 5) return makeResponse(calls % 2 === 0 ? 502 : 503);
    return makeResponse(200);
  };
  try {
    const res = await fetchWithRetry("https://example.test/api", undefined, {
      maxAttempts: 7,
      backoffMs: [1, 1, 1, 1, 1, 1],
      maxTotalWaitMs: 5000,
    });
    assert.equal(res.status, 200);
    assert.equal(calls, 6);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("retries network failure and succeeds", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) throw new TypeError("Failed to fetch");
    return makeResponse(200);
  };
  try {
    const res = await fetchWithRetry("https://example.test/api", undefined, {
      backoffMs: [1, 1],
    });
    assert.equal(res.status, 200);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

for (const status of [400, 401, 403, 404]) {
  test(`never retries HTTP ${status}`, async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return makeResponse(status);
    };
    try {
      const res = await fetchWithRetry("https://example.test/api", undefined, {
        backoffMs: [1, 1],
      });
      assert.equal(res.status, status);
      assert.equal(calls, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}

test("returns last 503 response after exhausting maxAttempts", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return makeResponse(503);
  };
  try {
    const res = await fetchWithRetry("https://example.test/api", undefined, {
      maxAttempts: 4,
      backoffMs: [1, 1, 1],
    });
    assert.equal(res.status, 503);
    assert.equal(calls, 4);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("respects AbortSignal cancellation immediately during backoff", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  const controller = new AbortController();
  globalThis.fetch = async () => {
    calls++;
    setTimeout(() => controller.abort(), 15);
    return makeResponse(503);
  };
  try {
    await assert.rejects(
      () =>
        fetchWithRetry(
          "https://example.test/api",
          { signal: controller.signal },
          { maxAttempts: 7, backoffMs: [5000, 5000] }
        ),
      (err) => err && err.name === "AbortError"
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("maxAttempts: 1 never repeats non-idempotent POST", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return makeResponse(502);
  };
  try {
    const res = await fetchWithRetry(
      "https://example.test/api/v1/onboarding",
      { method: "POST" },
      { maxAttempts: 1 }
    );
    assert.equal(res.status, 502);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
