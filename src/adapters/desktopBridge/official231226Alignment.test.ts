import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createOfficialDesktopBridge,
  getDesktopBootSnapshot,
  getDesktopDeviceClass,
  getDesktopManagedConfig,
  getDesktopPreferredLanguages,
  type RawClaudeEngineSurfaceBridge,
  type RawClaudeTelemetryBridge,
  type RawClaudeWebBridge,
  type RawElectronWindowBridge,
} from "./index";
import { fakeDesktopBridge } from "./fakeDesktopBridge";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("desktopBootGlobals (official 2.31226.1)", () => {
  it("reads populated window boot globals and returns defensive copies", () => {
    const managedConfig = { orgId: "org_123", allowAutoUpdate: false };
    const preferredLanguages = ["zh-CN", "en-US"];
    vi.stubGlobal("window", {
      desktopBootFeatures: { fileIndexWorker: true },
      desktopManagedConfig: managedConfig,
      desktopEnterpriseConfig: { tenant: "acme" },
      desktopTelemetryConfig: { enabled: true, sampleRate: 0.25 },
      desktopDeviceClass: "mac",
      desktopPreferredLanguages: preferredLanguages,
    });

    const managed = getDesktopManagedConfig();
    expect(managed).toEqual({ orgId: "org_123", allowAutoUpdate: false });
    managed.orgId = "mutated";
    expect(getDesktopManagedConfig()).toEqual({ orgId: "org_123", allowAutoUpdate: false });

    expect(getDesktopDeviceClass()).toBe("mac");

    const langs = getDesktopPreferredLanguages();
    expect(langs).toEqual(["zh-CN", "en-US"]);
    langs.push("fr-FR");
    expect(getDesktopPreferredLanguages()).toEqual(["zh-CN", "en-US"]);

    expect(getDesktopBootSnapshot()).toEqual({
      features: { fileIndexWorker: true },
      managedConfig: { orgId: "org_123", allowAutoUpdate: false },
      enterpriseConfig: { tenant: "acme" },
      telemetryConfig: { enabled: true, sampleRate: 0.25 },
      deviceClass: "mac",
      preferredLanguages: ["zh-CN", "en-US"],
    });
  });

  it("supports desktopFeatures fallback when desktopBootFeatures is absent", () => {
    vi.stubGlobal("window", {
      desktopFeatures: { engineSurface: true },
    });
    expect(getDesktopBootSnapshot().features).toEqual({ engineSurface: true });
  });

  it("falls back safely when globals are missing or malformed", () => {
    vi.stubGlobal("window", {
      desktopManagedConfig: ["not-a-record"],
      desktopEnterpriseConfig: null,
      desktopTelemetryConfig: "invalid",
      desktopPreferredLanguages: ["", 42],
    });
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      languages: ["en-GB", "en"],
    });

    expect(getDesktopManagedConfig()).toEqual({});
    expect(getDesktopDeviceClass()).toBe("windows");
    expect(getDesktopPreferredLanguages()).toEqual(["en-GB", "en"]);
    expect(getDesktopBootSnapshot()).toEqual({
      features: {},
      managedConfig: {},
      enterpriseConfig: {},
      telemetryConfig: {},
      deviceClass: "windows",
      preferredLanguages: ["en-GB", "en"],
    });
  });

  it("derives deviceClass from process.platform before navigator.userAgent and defaults to unknown", () => {
    expect(
      getDesktopDeviceClass({
        process: { platform: "darwin" },
        navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
      }),
    ).toBe("mac");

    expect(
      getDesktopDeviceClass({
        process: { platform: "linux" },
      }),
    ).toBe("linux");

    expect(
      getDesktopDeviceClass({
        navigator: { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
      }),
    ).toBe("mac");

    expect(
      getDesktopDeviceClass({
        navigator: { userAgent: "CustomRuntime/1.0" },
      }),
    ).toBe("unknown");

    expect(
      getDesktopPreferredLanguages({
        navigator: { language: "ja-JP" },
      }),
    ).toEqual(["ja-JP"]);

    expect(getDesktopPreferredLanguages({})).toEqual([]);
  });
});

describe("createOfficialDesktopBridge (official 2.31226.1 wiring)", () => {
  it("wires WindowControl show, scrim, layout, and sidebar placeholder methods", async () => {
    const show = vi.fn().mockResolvedValue(undefined);
    const setModalScrimActive = vi.fn().mockResolvedValue(undefined);
    const reportModalScrim = vi.fn().mockResolvedValue(undefined);
    const reportFrameLayout = vi.fn().mockResolvedValue(undefined);
    const reportSidebarPlaceholder = vi.fn().mockResolvedValue(undefined);

    const web: RawClaudeWebBridge = {
      WindowControl: {
        show,
        setModalScrimActive,
        reportModalScrim,
        reportFrameLayout,
        reportSidebarPlaceholder,
      },
    };

    const bridge = createOfficialDesktopBridge(web, undefined, undefined, {});

    await bridge.Window.show?.();
    await bridge.Window.setModalScrimActive?.(true);
    await bridge.Window.reportModalScrim?.("settings-modal", true);
    await bridge.Window.reportFrameLayout?.({ sidebarWidth: 260, headerHeight: 40 });
    await bridge.Window.reportSidebarPlaceholder?.({ visible: true, width: 260 });

    expect(show).toHaveBeenCalledTimes(1);
    expect(setModalScrimActive).toHaveBeenCalledWith(true);
    expect(reportModalScrim).toHaveBeenCalledWith("settings-modal", true);
    expect(reportFrameLayout).toHaveBeenCalledWith({ sidebarWidth: 260, headerHeight: 40 });
    expect(reportSidebarPlaceholder).toHaveBeenCalledWith({ visible: true, width: 260 });
  });

  it("wires Resources file-index, content-search-with-options, ssh target, and find overlay methods", async () => {
    const getProjectFileList = vi.fn().mockResolvedValue({
      version: 7,
      paths: ["src/index.ts", "README.md"],
    });
    const getProjectFileListIfChanged = vi.fn()
      .mockResolvedValueOnce({ changed: false, version: 7 })
      .mockResolvedValueOnce({ changed: true, version: 8, paths: ["src/index.ts", "src/new.ts"] });
    const searchFileContentsWithOptions = vi.fn().mockResolvedValue([
      { path: "src/index.ts", line: 12, preview: "desktopBridge" },
    ]);
    const setFocusedSshTarget = vi.fn().mockResolvedValue(undefined);
    const hideFindInPageOverlay = vi.fn().mockResolvedValue(undefined);

    const web: RawClaudeWebBridge = {
      Resources: {
        getProjectFileList,
        getProjectFileListIfChanged,
        searchFileContentsWithOptions,
        setFocusedSshTarget,
        hideFindInPageOverlay,
      },
    };

    const bridge = createOfficialDesktopBridge(web, undefined, undefined, {});

    const list = await bridge.Resources?.getProjectFileList?.("/repo");
    expect(getProjectFileList).toHaveBeenCalledWith("/repo");
    expect(list).toEqual({ version: 7, paths: ["src/index.ts", "README.md"] });

    const unchanged = await bridge.Resources?.getProjectFileListIfChanged?.(7, "/repo");
    expect(getProjectFileListIfChanged).toHaveBeenNthCalledWith(1, 7, "/repo");
    expect(unchanged).toEqual({ changed: false, version: 7 });

    const changed = await bridge.Resources?.getProjectFileListIfChanged?.(7, "/repo");
    expect(changed).toEqual({ changed: true, version: 8, paths: ["src/index.ts", "src/new.ts"] });

    const matches = await bridge.Resources?.searchFileContentsWithOptions?.("desktopBridge", {
      caseSensitive: true,
      maxResults: 50,
    });
    expect(searchFileContentsWithOptions).toHaveBeenCalledWith("desktopBridge", {
      caseSensitive: true,
      maxResults: 50,
    });
    expect(matches).toEqual([{ path: "src/index.ts", line: 12, preview: "desktopBridge" }]);

    await bridge.Resources?.setFocusedSshTarget?.({ host: "devbox", remoteCwd: "/srv/app" });
    expect(setFocusedSshTarget).toHaveBeenCalledWith({ host: "devbox", remoteCwd: "/srv/app" });

    await bridge.Resources?.setFocusedSshTarget?.(null);
    expect(setFocusedSshTarget).toHaveBeenLastCalledWith(null);

    await bridge.Resources?.hideFindInPageOverlay?.();
    expect(hideFindInPageOverlay).toHaveBeenCalledTimes(1);
  });

  it("normalizes Desktop file-index-worker SHA-1 string version and newline-delimited paths", async () => {
    const sha1V1 = "2fd4e1c67a2d28fced849ee1bb76e7391b93eb12";
    const sha1V2 = "de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3";
    const sha1Empty = "da39a3ee5e6b4b0d3255bfef95601890afd80709";

    const getProjectFileList = vi.fn().mockResolvedValue({
      version: sha1V1,
      paths: "src/\nsrc/index.ts\r\n\nREADME.md\n",
    });
    const getProjectFileListIfChanged = vi.fn()
      .mockResolvedValueOnce({ changed: false, version: sha1V1 })
      .mockResolvedValueOnce({
        changed: true,
        version: sha1V2,
        paths: "src/\nsrc/index.ts\r\nsrc/new.ts\r\n",
      })
      .mockResolvedValueOnce({
        changed: true,
        version: sha1Empty,
        paths: "",
      });

    const bridge = createOfficialDesktopBridge(
      {
        Resources: {
          getProjectFileList,
          getProjectFileListIfChanged,
        },
      },
      undefined,
      undefined,
      {},
    );

    const list = await bridge.Resources?.getProjectFileList?.("/repo");
    expect(list).toEqual({
      version: sha1V1,
      paths: ["src/", "src/index.ts", "README.md"],
    });

    const unchanged = await bridge.Resources?.getProjectFileListIfChanged?.(sha1V1, "/repo");
    expect(getProjectFileListIfChanged).toHaveBeenNthCalledWith(1, sha1V1, "/repo");
    expect(unchanged).toEqual({ changed: false, version: sha1V1 });

    const changed = await bridge.Resources?.getProjectFileListIfChanged?.(sha1V1, "/repo");
    expect(changed).toEqual({
      changed: true,
      version: sha1V2,
      paths: ["src/", "src/index.ts", "src/new.ts"],
    });

    const emptied = await bridge.Resources?.getProjectFileListIfChanged?.(sha1V2, "/repo");
    expect(emptied).toEqual({
      changed: true,
      version: sha1Empty,
      paths: [],
    });
  });

  it("wires electron_window::WindowManager, claude.engineSurface, and claude.telemetry", async () => {
    let capturedWindowListener: ((event: unknown) => void) | undefined;
    const unsubscribeSpy = vi.fn();

    const electronWindow: RawElectronWindowBridge = {
      WindowManager: {
        registerWindow: vi.fn().mockResolvedValue({ id: "win-1", registered: true }),
        unregisterWindow: vi.fn().mockResolvedValue(undefined),
        updateWindow: vi.fn().mockResolvedValue({ id: "win-1", title: "Updated" }),
        destroyWindow: vi.fn().mockResolvedValue(undefined),
        windowAction: vi.fn().mockResolvedValue({ ok: true }),
        getWindowState: vi.fn().mockResolvedValue({ id: "win-1", focused: true }),
        onWindowEvent: vi.fn((listener) => {
          capturedWindowListener = listener;
          return unsubscribeSpy;
        }),
      },
    };

    const engineSurface: RawClaudeEngineSurfaceBridge = {
      EngineSurface: {
        isAvailable: vi.fn().mockReturnValue(true),
        uiRender: vi.fn().mockResolvedValue({ rendered: true }),
        uiPress: vi.fn().mockResolvedValue({ pressed: "btn-ok" }),
        uiInput: vi.fn().mockResolvedValue({ value: "hello" }),
        uiSelect: vi.fn().mockResolvedValue({ selected: "opt-1" }),
        uiPromptEdit: vi.fn().mockResolvedValue({ edited: true }),
      },
    };

    const telemetry: RawClaudeTelemetryBridge = {
      reportRendererMemory: vi.fn().mockResolvedValue(undefined),
      reportPrintCall: vi.fn().mockResolvedValue(undefined),
    };

    const bridge = createOfficialDesktopBridge({}, undefined, undefined, {
      electronWindow,
      engineSurface,
      telemetry,
    });

    expect(await bridge.WindowManager?.registerWindow("win-1", { width: 800 })).toEqual({
      id: "win-1",
      registered: true,
    });
    expect(electronWindow.WindowManager?.registerWindow).toHaveBeenCalledWith("win-1", { width: 800 });

    expect(await bridge.WindowManager?.updateWindow("win-1", { title: "Updated" })).toEqual({
      id: "win-1",
      title: "Updated",
    });
    expect(await bridge.WindowManager?.windowAction("win-1", "focus", { steal: false })).toEqual({ ok: true });
    expect(electronWindow.WindowManager?.windowAction).toHaveBeenCalledWith("win-1", "focus", { steal: false });
    expect(await bridge.WindowManager?.getWindowState("win-1")).toEqual({ id: "win-1", focused: true });

    const seenEvents: unknown[] = [];
    const unsubscribe = bridge.WindowManager?.onWindowEvent((event) => seenEvents.push(event));
    capturedWindowListener?.({ type: "window-focused", windowId: "win-1" });
    expect(seenEvents).toEqual([{ type: "window-focused", windowId: "win-1" }]);
    unsubscribe?.();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);

    await bridge.WindowManager?.unregisterWindow("win-1");
    await bridge.WindowManager?.destroyWindow("win-1");
    expect(electronWindow.WindowManager?.unregisterWindow).toHaveBeenCalledWith("win-1");
    expect(electronWindow.WindowManager?.destroyWindow).toHaveBeenCalledWith("win-1");

    expect(bridge.EngineSurface?.isAvailable()).toBe(true);
    expect(await bridge.EngineSurface?.uiRender({ tree: [] })).toEqual({ rendered: true });
    expect(await bridge.EngineSurface?.uiPress("btn-ok")).toEqual({ pressed: "btn-ok" });
    expect(await bridge.EngineSurface?.uiInput("field-1", "hello")).toEqual({ value: "hello" });
    expect(await bridge.EngineSurface?.uiSelect("select-1", "opt-1")).toEqual({ selected: "opt-1" });
    expect(await bridge.EngineSurface?.uiPromptEdit("prompt-1", "updated")).toEqual({ edited: true });

    await bridge.Telemetry?.reportRendererMemory({ jsHeapSizeMB: 128 });
    await bridge.Telemetry?.reportPrintCall({ source: "shortcut" });
    expect(telemetry.reportRendererMemory).toHaveBeenCalledWith({ jsHeapSizeMB: 128 });
    expect(telemetry.reportPrintCall).toHaveBeenCalledWith({ source: "shortcut" });
  });

  it("falls back safely without throwing when running against an older shell missing 2.31226.1 APIs", async () => {
    const bridge = createOfficialDesktopBridge({ Resources: {} }, undefined, undefined, {});

    await expect(bridge.Window.show?.()).resolves.toBeUndefined();
    await expect(bridge.Window.setModalScrimActive?.(false)).resolves.toBeUndefined();
    await expect(bridge.Window.reportModalScrim?.("m1", false)).resolves.toBeUndefined();
    await expect(bridge.Window.reportFrameLayout?.({})).resolves.toBeUndefined();
    await expect(bridge.Window.reportSidebarPlaceholder?.({})).resolves.toBeUndefined();

    expect(await bridge.Resources?.getProjectFileList?.()).toEqual({ version: 0, paths: [] });
    expect(await bridge.Resources?.getProjectFileListIfChanged?.(4)).toEqual({ changed: false, version: 4 });
    expect(await bridge.Resources?.searchFileContentsWithOptions?.("needle")).toEqual([]);
    await expect(bridge.Resources?.setFocusedSshTarget?.(null)).resolves.toBeUndefined();
    await expect(bridge.Resources?.hideFindInPageOverlay?.()).resolves.toBeUndefined();

    expect(await bridge.WindowManager?.getWindowState("missing")).toBeNull();
    expect(typeof bridge.WindowManager?.onWindowEvent(() => {})).toBe("function");
    await expect(bridge.WindowManager?.unregisterWindow("missing")).resolves.toBeUndefined();
    await expect(bridge.WindowManager?.destroyWindow("missing")).resolves.toBeUndefined();

    expect(bridge.EngineSurface?.isAvailable()).toBe(false);
    await expect(bridge.EngineSurface?.uiRender({})).resolves.toBeUndefined();

    await expect(bridge.Telemetry?.reportRendererMemory({})).resolves.toBeUndefined();
    await expect(bridge.Telemetry?.reportPrintCall({})).resolves.toBeUndefined();
  });

  it("picks up window['electron_window'], window['claude.engineSurface'], and window['claude.telemetry'] when extra is omitted", async () => {
    const reportPrintCall = vi.fn().mockResolvedValue(undefined);
    const uiRender = vi.fn().mockResolvedValue({ ok: true });
    const getWindowState = vi.fn().mockResolvedValue({ id: "main", visible: true });

    vi.stubGlobal("window", {
      electron_window: { WindowManager: { getWindowState } },
      "claude.engineSurface": { EngineSurface: { uiRender } },
      "claude.telemetry": { reportPrintCall },
    });

    const bridge = createOfficialDesktopBridge({});
    expect(await bridge.WindowManager?.getWindowState("main")).toEqual({ id: "main", visible: true });
    expect(bridge.EngineSurface?.isAvailable()).toBe(true);
    expect(await bridge.EngineSurface?.uiRender("panel")).toEqual({ ok: true });
    await bridge.Telemetry?.reportPrintCall({ reason: "menu" });
    expect(reportPrintCall).toHaveBeenCalledWith({ reason: "menu" });
  });
});

describe("fakeDesktopBridge (official 2.31226.1 methods)", () => {
  it("provides deterministic non-throwing implementations for all new methods", async () => {
    await expect(fakeDesktopBridge.Window.show?.()).resolves.toBeUndefined();
    await expect(fakeDesktopBridge.Window.setModalScrimActive?.(true)).resolves.toBeUndefined();
    await expect(fakeDesktopBridge.Window.reportModalScrim?.("dialog-1", true)).resolves.toBeUndefined();
    await expect(fakeDesktopBridge.Window.reportFrameLayout?.({ width: 1200 })).resolves.toBeUndefined();
    await expect(fakeDesktopBridge.Window.reportSidebarPlaceholder?.({ collapsed: false })).resolves.toBeUndefined();

    expect(await fakeDesktopBridge.Resources?.getProjectFileList?.()).toEqual({ version: 1, paths: [] });
    expect(await fakeDesktopBridge.Resources?.getProjectFileListIfChanged?.(3)).toEqual({
      changed: false,
      version: 3,
    });
    expect(await fakeDesktopBridge.Resources?.getProjectFileListIfChanged?.("2fd4e1c67a2d28fced849ee1bb76e7391b93eb12")).toEqual({
      changed: false,
      version: "2fd4e1c67a2d28fced849ee1bb76e7391b93eb12",
    });
    expect(await fakeDesktopBridge.Resources?.searchFileContentsWithOptions?.("test", { limit: 10 })).toEqual([]);
    await expect(fakeDesktopBridge.Resources?.setFocusedSshTarget?.(null)).resolves.toBeUndefined();
    await expect(fakeDesktopBridge.Resources?.hideFindInPageOverlay?.()).resolves.toBeUndefined();

    const registered = await fakeDesktopBridge.WindowManager?.registerWindow("fake-win-1", { width: 640 });
    expect(registered).toEqual({ id: "fake-win-1", width: 640 });
    expect(await fakeDesktopBridge.WindowManager?.getWindowState("fake-win-1")).toEqual({
      id: "fake-win-1",
      width: 640,
    });
    expect(await fakeDesktopBridge.WindowManager?.updateWindow("fake-win-1", { width: 900 })).toEqual({
      id: "fake-win-1",
      width: 900,
    });
    expect(await fakeDesktopBridge.WindowManager?.windowAction("fake-win-1", "focus")).toEqual({
      ok: true,
      windowId: "fake-win-1",
      action: "focus",
      payload: undefined,
    });
    const unsubscribe = fakeDesktopBridge.WindowManager?.onWindowEvent(() => {});
    expect(typeof unsubscribe).toBe("function");
    unsubscribe?.();
    await fakeDesktopBridge.WindowManager?.unregisterWindow("fake-win-1");
    expect(await fakeDesktopBridge.WindowManager?.getWindowState("fake-win-1")).toBeNull();
    await fakeDesktopBridge.WindowManager?.destroyWindow("fake-win-1");

    expect(fakeDesktopBridge.EngineSurface?.isAvailable()).toBe(false);
    expect(await fakeDesktopBridge.EngineSurface?.uiRender({})).toBeNull();
    expect(await fakeDesktopBridge.EngineSurface?.uiPress({})).toBeNull();
    expect(await fakeDesktopBridge.EngineSurface?.uiInput({})).toBeNull();
    expect(await fakeDesktopBridge.EngineSurface?.uiSelect({})).toBeNull();
    expect(await fakeDesktopBridge.EngineSurface?.uiPromptEdit({})).toBeNull();

    await expect(fakeDesktopBridge.Telemetry?.reportRendererMemory({ mb: 64 })).resolves.toBeUndefined();
    await expect(fakeDesktopBridge.Telemetry?.reportPrintCall({ page: 1 })).resolves.toBeUndefined();
  });
});
