import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getPreviewHeaderMenuOpen,
  setPreviewHeaderMenuOpen,
  subscribePreviewHeaderMenuOpen,
} from "./OfficialPreviewHeaderChrome";
import {
  createPreviewRevealController,
  isLivePreviewUrl,
  resolveBoundPreviewServer,
  shouldHidePreviewHostSurface,
  subscribePreviewRevealRequested,
  subscribePreviewUrlChanged,
  type PreviewHostSurfaceOverlayFlags,
  type RestoredPreviewServerState,
} from "./OfficialPreviewPane";
import { createOfficialSidePaneSessionStore } from "./officialSidePaneSessionStore";

const ALL_CLOSED: PreviewHostSurfaceOverlayFlags = {
  sketchMode: false,
  allowedSitesOpen: false,
  autoVerifyPrompt: false,
  transcriptLinksOpen: false,
  chromeImportOverlayOpen: false,
  headerMenuOpen: false,
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("OfficialPreviewPane WebContentsView overlay hiding", () => {
  it("keeps the native preview host surface visible when all overlays, modals, and menus are closed", () => {
    expect(shouldHidePreviewHostSurface(ALL_CLOSED)).toBe(false);
  });

  it.each([
    "sketchMode",
    "allowedSitesOpen",
    "autoVerifyPrompt",
    "transcriptLinksOpen",
    "chromeImportOverlayOpen",
    "headerMenuOpen",
  ] as const)("hides the native preview host surface when %s is open", (flag) => {
    expect(shouldHidePreviewHostSurface({ ...ALL_CLOSED, [flag]: true })).toBe(true);
  });

  it("keeps the native preview host surface hidden while multiple overlays or header menus are open", () => {
    expect(
      shouldHidePreviewHostSurface({
        ...ALL_CLOSED,
        allowedSitesOpen: true,
        chromeImportOverlayOpen: true,
        headerMenuOpen: true,
      }),
    ).toBe(true);
  });
});

describe("OfficialPreviewHeaderChrome open menu tracking", () => {
  const globeMenu = Symbol("test-globe-menu");
  const overflowMenu = Symbol("test-overflow-menu");

  afterEach(() => {
    setPreviewHeaderMenuOpen(globeMenu, false);
    setPreviewHeaderMenuOpen(overflowMenu, false);
  });

  it("tracks open state across Globe and Overflow menus and notifies only on aggregate transitions", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribePreviewHeaderMenuOpen(onChange);

    expect(getPreviewHeaderMenuOpen()).toBe(false);

    // Opening Globe menu hides the native WebContentsView.
    setPreviewHeaderMenuOpen(globeMenu, true);
    expect(getPreviewHeaderMenuOpen()).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);

    // Duplicate open calls are idempotent.
    setPreviewHeaderMenuOpen(globeMenu, true);
    expect(onChange).toHaveBeenCalledTimes(1);

    // Switching directly to Overflow menu keeps the aggregate state open without flickering.
    setPreviewHeaderMenuOpen(overflowMenu, true);
    expect(getPreviewHeaderMenuOpen()).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);

    setPreviewHeaderMenuOpen(globeMenu, false);
    expect(getPreviewHeaderMenuOpen()).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);

    // Closing the last open menu restores the native WebContentsView.
    setPreviewHeaderMenuOpen(overflowMenu, false);
    expect(getPreviewHeaderMenuOpen()).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(2);

    // Repeated close calls are idempotent.
    setPreviewHeaderMenuOpen(overflowMenu, false);
    expect(getPreviewHeaderMenuOpen()).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(2);

    unsubscribe();
  });
});

describe("OfficialPreviewPane URL validation and previewUrlChanged subscription", () => {
  it("validates live preview URLs and rejects blank, error, and unsafe schemes", () => {
    expect(isLivePreviewUrl("https://wzyp.cn/shop/ainice")).toBe(true);
    expect(isLivePreviewUrl("http://127.0.0.1:3000/dashboard")).toBe(true);
    expect(isLivePreviewUrl("  https://example.com/path?q=1  ")).toBe(true);
    expect(isLivePreviewUrl("file:///tmp/preview.html")).toBe(true);
    expect(isLivePreviewUrl("file:///tmp/preview.html", { allowFile: false })).toBe(false);

    expect(isLivePreviewUrl("")).toBe(false);
    expect(isLivePreviewUrl("   ")).toBe(false);
    expect(isLivePreviewUrl("about:blank")).toBe(false);
    expect(isLivePreviewUrl("chrome-error://chromewebdata/")).toBe(false);
    expect(isLivePreviewUrl("javascript:alert(1)")).toBe(false);
    expect(isLivePreviewUrl("data:text/html,<h1>hi</h1>")).toBe(false);
    expect(isLivePreviewUrl("ftp://example.com/file")).toBe(false);
    expect(isLivePreviewUrl("not-a-url")).toBe(false);
    expect(isLivePreviewUrl(null)).toBe(false);
    expect(isLivePreviewUrl(undefined)).toBe(false);
  });

  it("forwards valid URL updates for the active serverId, rejects invalid URLs, and unsubscribes cleanly", () => {
    let emitted: ((serverId: string, url: string) => void) | null = null;
    const unsubscribeSpy = vi.fn(() => {
      emitted = null;
    });
    const onPreviewUrlChanged = vi.fn((listener: (serverId: string, url: string) => void) => {
      emitted = listener;
      return unsubscribeSpy;
    });
    const received: string[] = [];

    const cleanup = subscribePreviewUrlChanged({ onPreviewUrlChanged }, "srv:preview-1", (url) => {
      received.push(url);
    });

    expect(onPreviewUrlChanged).toHaveBeenCalledTimes(1);
    expect(emitted).not.toBeNull();

    // Matching serverId with valid URLs updates address bar / nav.
    emitted?.("srv:preview-1", "http://127.0.0.1:3000/dashboard");
    emitted?.("srv:preview-1", "  https://example.com/callback?ok=1  ");
    emitted?.("srv:preview-1", "file:///tmp/report.html");

    // Unrelated serverId, blank, error, and unsafe URLs are ignored.
    emitted?.("srv:other", "http://127.0.0.1:3000/ignored");
    emitted?.("srv:preview-1", "");
    emitted?.("srv:preview-1", "   ");
    emitted?.("srv:preview-1", "about:blank");
    emitted?.("srv:preview-1", "chrome-error://chromewebdata/");
    emitted?.("srv:preview-1", "javascript:alert(1)");
    emitted?.("srv:preview-1", "data:text/html,<h1>bad</h1>");
    emitted?.("srv:preview-1", "ftp://example.com/file");
    emitted?.("srv:preview-1", null as unknown as string);

    expect(received).toEqual([
      "http://127.0.0.1:3000/dashboard",
      "https://example.com/callback?ok=1",
      "file:///tmp/report.html",
    ]);

    cleanup();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);
    expect(emitted).toBeNull();
  });

  it("stops forwarding events after cleanup even when previewUrlChanged returns void", () => {
    let emitted: ((serverId: string, url: string) => void) | null = null;
    const previewUrlChanged = vi.fn((listener: (serverId: string, url: string) => void) => {
      emitted = listener;
    });
    const received: string[] = [];

    const cleanup = subscribePreviewUrlChanged({ previewUrlChanged }, "browse_local", (url) => {
      received.push(url);
    });

    emitted?.("browse_local", "https://docs.example.com/guide");
    expect(received).toEqual(["https://docs.example.com/guide"]);

    // Void unsubscribe return still yields a safe cleanup that blocks late callbacks.
    expect(() => cleanup()).not.toThrow();
    emitted?.("browse_local", "https://docs.example.com/after-unmount");
    expect(received).toEqual(["https://docs.example.com/guide"]);
  });

  it("does not subscribe when liveServerId or launch bridge is absent", () => {
    const onPreviewUrlChanged = vi.fn();
    const received: string[] = [];

    const cleanupNullServer = subscribePreviewUrlChanged({ onPreviewUrlChanged }, null, (url) => {
      received.push(url);
    });
    const cleanupNullBridge = subscribePreviewUrlChanged(null, "srv:preview-1", (url) => {
      received.push(url);
    });

    expect(onPreviewUrlChanged).not.toHaveBeenCalled();
    expect(received).toEqual([]);
    expect(() => cleanupNullServer()).not.toThrow();
    expect(() => cleanupNullBridge()).not.toThrow();
  });
});

describe("OfficialPreviewPane previewRevealRequested subscription, ordering, and restoration", () => {
  it("subscribes via onPreviewRevealRequested, filters invalid payloads, binds preview pane, and cleans up", () => {
    let emitted: ((serverId: string, url?: string) => void) | null = null;
    const unsubscribeSpy = vi.fn(() => {
      emitted = null;
    });
    const onPreviewRevealRequested = vi.fn((listener: (serverId: string, url?: string) => void) => {
      emitted = listener;
      return unsubscribeSpy;
    });
    const store = createOfficialSidePaneSessionStore();
    store.getState().reset("sess-reveal-1");
    const received: Array<{ serverId: string; url?: string }> = [];

    const cleanup = subscribePreviewRevealRequested({ onPreviewRevealRequested }, (serverId, url) => {
      received.push({ serverId, url });
      store.getState().bindPreviewServer(serverId);
      store.getState().setSidePane("preview");
    });

    expect(onPreviewRevealRequested).toHaveBeenCalledTimes(1);

    // Invalid serverId or non-http(s) URL payloads are ignored.
    emitted?.("", "https://wzyp.cn/shop/ainice");
    emitted?.("   ", "https://wzyp.cn/shop/ainice");
    emitted?.("browse_mcp", "");
    emitted?.("browse_mcp", "about:blank");
    emitted?.("browse_mcp", "file:///etc/passwd");
    emitted?.("browse_mcp", "chrome-error://chromewebdata/");
    emitted?.("browse_mcp", "javascript:alert(1)");
    emitted?.("browse_mcp", "data:text/html,bad");
    emitted?.("browse_mcp", null as unknown as string);
    expect(received).toEqual([]);
    expect(store.getState().sidePane).toBe("none");
    expect(store.getState().previewServerId).toBeUndefined();

    // Valid http/https reveals (trimmed) and serverId-only reveals are forwarded.
    emitted?.("browse_mcp", "  https://wzyp.cn/shop/ainice  ");
    emitted?.("browse_mcp", "http://localhost:5173/app");
    emitted?.("browse_mcp");

    expect(received).toEqual([
      { serverId: "browse_mcp", url: "https://wzyp.cn/shop/ainice" },
      { serverId: "browse_mcp", url: "http://localhost:5173/app" },
      { serverId: "browse_mcp", url: undefined },
    ]);
    expect(store.getState().previewServerId).toBe("browse_mcp");
    expect(store.getState().sidePane).toBe("preview");

    cleanup();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);
    expect(emitted).toBeNull();
  });

  it("stops forwarding reveal events after cleanup on void-returning fallback and handles null bridge", () => {
    let emitted: ((serverId: string, url?: string) => void) | null = null;
    const previewRevealRequested = vi.fn((listener: (serverId: string, url?: string) => void) => {
      emitted = listener;
    });
    const received: Array<{ serverId: string; url?: string }> = [];

    const cleanup = subscribePreviewRevealRequested({ previewRevealRequested }, (serverId, url) => {
      received.push({ serverId, url });
    });

    emitted?.("browse_mcp", "https://wzyp.cn/shop/ainice");
    expect(received).toEqual([{ serverId: "browse_mcp", url: "https://wzyp.cn/shop/ainice" }]);

    expect(() => cleanup()).not.toThrow();
    emitted?.("browse_mcp", "https://wzyp.cn/shop/after-cleanup");
    expect(received).toEqual([{ serverId: "browse_mcp", url: "https://wzyp.cn/shop/ainice" }]);

    const noopCleanup = subscribePreviewRevealRequested(null, () => {
      throw new Error("should not fire");
    });
    expect(() => noopCleanup()).not.toThrow();
  });

  it("prevents an older async reveal from overwriting a newer synchronous reveal", async () => {
    const firstLookup = createDeferred<string | null>();
    const launch = {
      getPreviewUrl: vi.fn((id?: string) =>
        id === "browse_old" ? firstLookup.promise : Promise.resolve(null),
      ),
      showPreview: vi.fn(() => true),
    };
    const applied: RestoredPreviewServerState[] = [];
    const controller = createPreviewRevealController({
      getLaunch: () => launch,
      onApply: (state) => applied.push(state),
    });

    // Reveal #1 has no URL and awaits resolveBoundPreviewServer.
    const firstPromise = controller.handleReveal("browse_old");
    // Reveal #2 arrives with a URL and applies synchronously.
    await controller.handleReveal("browse_new", "https://example.com/new");

    // Now reveal #1 resolves late — it must NOT overwrite reveal #2.
    firstLookup.resolve("https://example.com/stale");
    await firstPromise;

    expect(applied).toEqual([
      {
        serverId: "browse_new",
        previewUrl: "https://example.com/new",
        pageUrl: "https://example.com/new",
        hostMode: true,
        probeDone: true,
      },
    ]);
  });

  it("drops out-of-order async reveals and ignores resolutions after dispose", async () => {
    const firstLookup = createDeferred<string | null>();
    const secondLookup = createDeferred<string | null>();
    const thirdLookup = createDeferred<string | null>();
    const launch = {
      getPreviewUrl: vi.fn((id?: string) => {
        if (id === "browse_1") return firstLookup.promise;
        if (id === "browse_2") return secondLookup.promise;
        if (id === "browse_3") return thirdLookup.promise;
        return Promise.resolve(null);
      }),
      showPreview: vi.fn(() => true),
    };
    const applied: RestoredPreviewServerState[] = [];
    const controller = createPreviewRevealController({
      getLaunch: () => launch,
      onApply: (state) => applied.push(state),
    });

    const p1 = controller.handleReveal("browse_1");
    const p2 = controller.handleReveal("browse_2");

    secondLookup.resolve("https://example.com/second");
    await p2;
    firstLookup.resolve("https://example.com/first");
    await p1;

    expect(applied.map((row) => row.serverId)).toEqual(["browse_2"]);

    // In-flight reveal resolving after dispose() is ignored.
    const p3 = controller.handleReveal("browse_3");
    controller.dispose();
    thirdLookup.resolve("https://example.com/third");
    await p3;

    expect(applied.map((row) => row.serverId)).toEqual(["browse_2"]);
  });

  it("restores a bound browse_mcp serverId via getPreviewUrl even when activeServers is empty", async () => {
    const activeServers = vi.fn(async () => []);
    const getPreviewUrl = vi.fn(async (id?: string) =>
      id === "browse_mcp" ? "https://wzyp.cn/shop/ainice" : null,
    );
    const getNavigationState = vi.fn(async () => ({ url: "about:blank" }));
    const showPreview = vi.fn(() => true);

    expect(await activeServers()).toEqual([]);

    const restored = await resolveBoundPreviewServer(
      { getPreviewUrl, getNavigationState, showPreview },
      "browse_mcp",
    );

    expect(getPreviewUrl).toHaveBeenCalledWith("browse_mcp");
    expect(getNavigationState).not.toHaveBeenCalled();
    expect(restored).toEqual({
      serverId: "browse_mcp",
      previewUrl: "https://wzyp.cn/shop/ainice",
      pageUrl: "https://wzyp.cn/shop/ainice",
      hostMode: true,
      probeDone: true,
    });
  });

  it("falls back to getNavigationState when getPreviewUrl returns null or blank for browse_mcp", async () => {
    const getPreviewUrl = vi.fn(async () => "about:blank");
    const getNavigationState = vi.fn(async (id: string) =>
      id === "browse_mcp"
        ? { canGoBack: true, canGoForward: false, url: "https://wzyp.cn/shop/ainice" }
        : null,
    );

    const restored = await resolveBoundPreviewServer(
      { getPreviewUrl, getNavigationState },
      "browse_mcp",
    );

    expect(getPreviewUrl).toHaveBeenCalledWith("browse_mcp");
    expect(getNavigationState).toHaveBeenCalledWith("browse_mcp");
    expect(restored).toEqual({
      serverId: "browse_mcp",
      previewUrl: "https://wzyp.cn/shop/ainice",
      pageUrl: "https://wzyp.cn/shop/ainice",
      hostMode: false,
      probeDone: true,
    });

    const missing = await resolveBoundPreviewServer(
      {
        getPreviewUrl: async () => null,
        getNavigationState: async () => ({ url: "about:blank" }),
      },
      "browse_mcp",
    );
    expect(missing).toBeNull();
  });
});
