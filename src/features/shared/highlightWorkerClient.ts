import type { HighlightWorkerRequest, HighlightWorkerResponse } from "./highlightWorker";

export type { HighlightWorkerRequest, HighlightWorkerResponse };

export type HighlightResult = {
  html: string;
  language?: string;
};

export type HighlightOptions = {
  signal?: AbortSignal;
  timeoutMs?: number;
};

export type HighlightWorkerLike = {
  postMessage: (message: HighlightWorkerRequest) => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent<HighlightWorkerResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror?: ((event: MessageEvent) => void) | null;
};

export type HighlightWorkerClientOptions = {
  maxCacheEntries?: number;
  defaultTimeoutMs?: number;
  workerFactory?: () => HighlightWorkerLike | null;
  fallbackHighlight?: (code: string, language?: string) => Promise<HighlightResult>;
};

type PendingRequest = {
  code: string;
  language: string | undefined;
  cacheKey: string;
  signal: AbortSignal | undefined;
  resolve: (result: HighlightResult) => void;
  reject: (error: Error) => void;
  cleanup: () => void;
};

const DEFAULT_MAX_CACHE_ENTRIES = 256;
const DEFAULT_TIMEOUT_MS = 5_000;

function createNamedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

function createCacheKey(code: string, language?: string): string {
  return `${language?.trim() ?? ""}\0${code}`;
}

async function defaultFallbackHighlight(
  code: string,
  language?: string,
): Promise<HighlightResult> {
  const { default: hljs } = await import("highlight.js");
  const normalized = language?.trim();
  if (normalized && hljs.getLanguage(normalized)) {
    const result = hljs.highlight(code, { language: normalized, ignoreIllegals: true });
    return {
      html: result.value,
      language: result.language ?? normalized,
    };
  }
  const result = hljs.highlightAuto(code);
  return {
    html: result.value,
    language: result.language,
  };
}

function defaultWorkerFactory(): HighlightWorkerLike | null {
  if (typeof Worker !== "function") return null;
  try {
    return new Worker(new URL("./highlightWorker.ts", import.meta.url), {
      type: "module",
    });
  } catch {
    return null;
  }
}

export class HighlightWorkerClient {
  private readonly maxCacheEntries: number;
  private readonly defaultTimeoutMs: number;
  private readonly workerFactory: () => HighlightWorkerLike | null;
  private readonly fallbackHighlight: (
    code: string,
    language?: string,
  ) => Promise<HighlightResult>;

  private readonly cache = new Map<string, HighlightResult>();
  private readonly pending = new Map<number, PendingRequest>();
  private worker: HighlightWorkerLike | null = null;
  private workerUnavailable = false;
  private hasReceivedValidMessage = false;
  private nextRequestId = 1;

  constructor(options: HighlightWorkerClientOptions = {}) {
    this.maxCacheEntries = Math.max(1, options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES);
    this.defaultTimeoutMs = Math.max(1, options.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS);
    this.workerFactory = options.workerFactory ?? defaultWorkerFactory;
    this.fallbackHighlight = options.fallbackHighlight ?? defaultFallbackHighlight;
  }

  get cacheSize(): number {
    return this.cache.size;
  }

  private getCached(key: string): HighlightResult | undefined {
    const hit = this.cache.get(key);
    if (!hit) return undefined;
    // Refresh recency for LRU ordering.
    this.cache.delete(key);
    this.cache.set(key, hit);
    return hit;
  }

  private setCached(key: string, value: HighlightResult): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    this.cache.set(key, value);
    while (this.cache.size > this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      this.cache.delete(oldestKey);
    }
  }

  private ensureWorker(): HighlightWorkerLike | null {
    if (this.worker) return this.worker;
    if (this.workerUnavailable) return null;

    const created = this.workerFactory();
    if (!created) {
      this.workerUnavailable = true;
      return null;
    }

    this.hasReceivedValidMessage = false;
    created.onmessage = (event: MessageEvent<HighlightWorkerResponse>) => {
      if (this.worker !== created) return;
      this.handleWorkerMessage(event.data);
    };
    created.onerror = () => {
      if (this.worker !== created) return;
      this.handleWorkerError();
    };
    created.onmessageerror = () => {
      if (this.worker !== created) return;
      this.resetBrokenWorker(createNamedError("WorkerError", "Highlight worker message deserialization failed"));
    };

    this.worker = created;
    return created;
  }

  private handleWorkerMessage(response: HighlightWorkerResponse): void {
    if (!response || typeof response.id !== "number") return;
    this.hasReceivedValidMessage = true;
    const entry = this.pending.get(response.id);
    if (!entry) return;
    this.pending.delete(response.id);
    entry.cleanup();

    if (response.error) {
      entry.reject(new Error(response.error));
      return;
    }
    const result: HighlightResult = {
      html: response.html,
      language: response.language,
    };
    this.setCached(entry.cacheKey, result);
    entry.resolve(result);
  }

  private terminateWorker(): void {
    const active = this.worker;
    this.worker = null;
    this.hasReceivedValidMessage = false;
    if (active) {
      active.onmessage = null;
      active.onerror = null;
      active.onmessageerror = null;
      try {
        active.terminate();
      } catch {
        /* ignore terminate errors */
      }
    }
  }

  private handleWorkerError(): void {
    if (!this.hasReceivedValidMessage) {
      this.terminateWorker();
      this.workerUnavailable = true;
      const entries = [...this.pending.values()];
      this.pending.clear();
      for (const entry of entries) {
        entry.cleanup();
        void this.runFallback(entry.code, entry.language, entry.cacheKey, entry.signal).then(
          entry.resolve,
          entry.reject,
        );
      }
      return;
    }
    this.resetBrokenWorker(createNamedError("WorkerError", "Highlight worker encountered an error"));
  }

  private resetBrokenWorker(reason: Error): void {
    this.terminateWorker();
    this.rejectAllPending(reason);
  }

  private rejectAllPending(reason: Error): void {
    const entries = [...this.pending.values()];
    this.pending.clear();
    for (const entry of entries) {
      entry.cleanup();
      entry.reject(reason);
    }
  }

  private runFallback(
    code: string,
    language: string | undefined,
    cacheKey: string,
    signal: AbortSignal | undefined,
  ): Promise<HighlightResult> {
    if (signal?.aborted) {
      return Promise.reject(createNamedError("AbortError", "Highlight request was aborted"));
    }

    return new Promise<HighlightResult>((resolve, reject) => {
      let settled = false;
      const onAbort = () => {
        if (settled) return;
        settled = true;
        reject(createNamedError("AbortError", "Highlight request was aborted"));
      };

      signal?.addEventListener("abort", onAbort, { once: true });

      void this.fallbackHighlight(code, language).then(
        (result) => {
          signal?.removeEventListener("abort", onAbort);
          if (settled) return;
          settled = true;
          this.setCached(cacheKey, result);
          resolve(result);
        },
        (error: unknown) => {
          signal?.removeEventListener("abort", onAbort);
          if (settled) return;
          settled = true;
          reject(error instanceof Error ? error : new Error(String(error)));
        },
      );
    });
  }

  highlight(
    code: string,
    language?: string,
    options: HighlightOptions = {},
  ): Promise<HighlightResult> {
    const { signal } = options;
    if (signal?.aborted) {
      return Promise.reject(createNamedError("AbortError", "Highlight request was aborted"));
    }

    const cacheKey = createCacheKey(code, language);
    const cached = this.getCached(cacheKey);
    if (cached) {
      return Promise.resolve(cached);
    }

    const worker = this.ensureWorker();
    if (!worker) {
      return this.runFallback(code, language, cacheKey, signal);
    }

    const id = this.nextRequestId++;
    const timeoutMs = Math.max(1, options.timeoutMs ?? this.defaultTimeoutMs);

    return new Promise<HighlightResult>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | null = null;

      const onAbort = () => {
        const entry = this.pending.get(id);
        if (!entry) return;
        this.pending.delete(id);
        entry.cleanup();
        reject(createNamedError("AbortError", "Highlight request was aborted"));
      };

      const cleanup = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        signal?.removeEventListener("abort", onAbort);
      };

      timer = setTimeout(() => {
        if (!this.pending.has(id)) return;
        this.resetBrokenWorker(
          createNamedError("TimeoutError", `Highlight request timed out after ${timeoutMs}ms`),
        );
      }, timeoutMs);

      signal?.addEventListener("abort", onAbort, { once: true });

      this.pending.set(id, {
        code,
        language,
        cacheKey,
        signal,
        resolve,
        reject,
        cleanup,
      });

      try {
        worker.postMessage({ id, code, language });
      } catch (error) {
        const entry = this.pending.get(id);
        if (entry) {
          this.pending.delete(id);
          entry.cleanup();
        }
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  dispose(): void {
    this.terminateWorker();
    this.workerUnavailable = false;
    this.rejectAllPending(createNamedError("AbortError", "HighlightWorkerClient disposed"));
    this.cache.clear();
  }
}

let singletonClient: HighlightWorkerClient | null = null;

export function getHighlightWorkerClient(): HighlightWorkerClient {
  if (!singletonClient) {
    singletonClient = new HighlightWorkerClient();
  }
  return singletonClient;
}

export function highlightCode(
  code: string,
  language?: string,
  options?: HighlightOptions,
): Promise<HighlightResult> {
  return getHighlightWorkerClient().highlight(code, language, options);
}

export function disposeHighlightWorkerClient(): void {
  if (!singletonClient) return;
  singletonClient.dispose();
  singletonClient = null;
}
