import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HighlightWorkerClient,
  disposeHighlightWorkerClient,
  highlightCode,
  type HighlightWorkerLike,
  type HighlightWorkerRequest,
  type HighlightWorkerResponse,
} from "./highlightWorkerClient";

class MockHighlightWorker implements HighlightWorkerLike {
  onmessage: ((event: MessageEvent<HighlightWorkerResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;

  readonly posted: HighlightWorkerRequest[] = [];
  terminated = false;
  autoReply = true;

  postMessage(message: HighlightWorkerRequest): void {
    this.posted.push(message);
    if (!this.autoReply) return;
    queueMicrotask(() => {
      this.emitResponse({
        id: message.id,
        html: `<span class="hljs-code">${message.code}</span>`,
        language: message.language ?? "plaintext",
      });
    });
  }

  emitResponse(response: HighlightWorkerResponse): void {
    this.onmessage?.({ data: response } as MessageEvent<HighlightWorkerResponse>);
  }

  emitError(): void {
    this.onerror?.(new Event("error") as ErrorEvent);
  }

  terminate(): void {
    this.terminated = true;
  }
}

afterEach(() => {
  disposeHighlightWorkerClient();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("HighlightWorkerClient", () => {
  it("completes a worker message round-trip via mocked global Worker", async () => {
    const worker = new MockHighlightWorker();
    const WorkerCtor = vi.fn(() => worker);
    vi.stubGlobal("Worker", WorkerCtor);

    const result = await highlightCode("const answer = 42;", "typescript");

    expect(WorkerCtor).toHaveBeenCalledTimes(1);
    expect(worker.posted).toEqual([
      { id: 1, code: "const answer = 42;", language: "typescript" },
    ]);
    expect(result).toEqual({
      html: '<span class="hljs-code">const answer = 42;</span>',
      language: "typescript",
    });
  });

  it("serves repeat requests from the bounded LRU cache and evicts least-recently-used entries", async () => {
    const worker = new MockHighlightWorker();
    const client = new HighlightWorkerClient({
      maxCacheEntries: 2,
      workerFactory: () => worker,
    });

    const first = await client.highlight("alpha", "ts");
    const hit = await client.highlight("alpha", "ts");
    expect(hit).toEqual(first);
    expect(worker.posted).toHaveLength(1);

    await client.highlight("beta", "ts");
    // Refresh "alpha" so "beta" becomes least-recently-used.
    await client.highlight("alpha", "ts");
    expect(worker.posted).toHaveLength(2);

    // Inserting "gamma" should evict "beta", keeping "alpha" and "gamma".
    await client.highlight("gamma", "ts");
    expect(client.cacheSize).toBe(2);
    expect(worker.posted).toHaveLength(3);

    // "alpha" must still be a cache hit.
    await client.highlight("alpha", "ts");
    expect(worker.posted).toHaveLength(3);

    // "beta" was evicted, so requesting it posts to the worker again.
    await client.highlight("beta", "ts");
    expect(worker.posted).toHaveLength(4);

    client.dispose();
  });

  it("cancels immediately when AbortSignal is already aborted and cancels in-flight requests cleanly", async () => {
    const worker = new MockHighlightWorker();
    worker.autoReply = false;
    const client = new HighlightWorkerClient({
      workerFactory: () => worker,
    });

    const alreadyAborted = new AbortController();
    alreadyAborted.abort();
    await expect(
      client.highlight("const a = 1;", "ts", { signal: alreadyAborted.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(worker.posted).toHaveLength(0);

    const controller = new AbortController();
    const pendingPromise = client.highlight("const b = 2;", "ts", {
      signal: controller.signal,
    });
    expect(worker.posted).toHaveLength(1);

    controller.abort();
    await expect(pendingPromise).rejects.toMatchObject({ name: "AbortError" });

    // Late worker response for the cancelled request must not pollute the cache.
    worker.emitResponse({
      id: worker.posted[0].id,
      html: "<span>late</span>",
      language: "ts",
    });
    expect(client.cacheSize).toBe(0);

    client.dispose();
  });

  it("rejects with TimeoutError and resets the hung worker so future requests spawn a fresh worker", async () => {
    vi.useFakeTimers();
    const hungWorker = new MockHighlightWorker();
    hungWorker.autoReply = false;
    const freshWorker = new MockHighlightWorker();
    const workers = [hungWorker, freshWorker];
    const workerFactory = vi.fn(() => workers.shift() ?? null);
    const client = new HighlightWorkerClient({
      defaultTimeoutMs: 50,
      workerFactory,
    });

    const promise = client.highlight("slow()", "js");
    const rejection = expect(promise).rejects.toMatchObject({ name: "TimeoutError" });
    await vi.advanceTimersByTimeAsync(60);
    await rejection;
    expect(hungWorker.terminated).toBe(true);

    const recovered = await client.highlight("fast()", "js");
    expect(workerFactory).toHaveBeenCalledTimes(2);
    expect(freshWorker.posted).toHaveLength(1);
    expect(recovered).toEqual({
      html: '<span class="hljs-code">fast()</span>',
      language: "js",
    });

    client.dispose();
  });

  it("marks worker unavailable and falls back when onerror fires before any valid message", async () => {
    const brokenWorker = new MockHighlightWorker();
    brokenWorker.autoReply = false;
    const workerFactory = vi.fn(() => brokenWorker);
    const fallbackHighlight = vi.fn(async (code: string, language?: string) => ({
      html: `<span class="hljs-fallback">${code}</span>`,
      language: language ?? "plaintext",
    }));
    const client = new HighlightWorkerClient({
      workerFactory,
      fallbackHighlight,
    });

    const firstPromise = client.highlight("const x = 1;", "ts");
    brokenWorker.emitError();

    const firstResult = await firstPromise;
    expect(brokenWorker.terminated).toBe(true);
    expect(firstResult).toEqual({
      html: '<span class="hljs-fallback">const x = 1;</span>',
      language: "ts",
    });

    const secondResult = await client.highlight("const y = 2;", "ts");
    expect(secondResult).toEqual({
      html: '<span class="hljs-fallback">const y = 2;</span>',
      language: "ts",
    });
    expect(workerFactory).toHaveBeenCalledTimes(1);
    expect(fallbackHighlight).toHaveBeenCalledTimes(2);

    client.dispose();
  });

  it("falls back to main-thread highlight.js when Worker is unavailable", async () => {
    vi.stubGlobal("Worker", undefined);

    const result = await highlightCode("const value: number = 123;", "typescript");
    expect(result.language).toBe("typescript");
    expect(result.html).toContain("hljs-keyword");
    expect(result.html).toContain("const");
    expect(result.html).toContain("123");

    const autoResult = await highlightCode('{"hello": true}');
    expect(autoResult.html).toContain("hello");
  });

  it("disposes active worker, rejects in-flight requests, and clears cache", async () => {
    const worker = new MockHighlightWorker();
    worker.autoReply = false;
    const client = new HighlightWorkerClient({
      workerFactory: () => worker,
    });

    const firstPromise = client.highlight("first", "ts");
    worker.emitResponse({ id: worker.posted[0].id, html: "<span>first</span>", language: "ts" });
    await firstPromise;
    expect(client.cacheSize).toBe(1);

    const inflight = client.highlight("second", "ts");
    client.dispose();

    expect(worker.terminated).toBe(true);
    expect(client.cacheSize).toBe(0);
    await expect(inflight).rejects.toMatchObject({ name: "AbortError" });
  });
});
