import { isForbiddenKey, type SetupBag } from "./setup3pSchema";

export type SetupPlatform = "darwin" | "win32" | "linux" | string;

export type SetupConfigEntry = {
  id: string;
  name: string;
  provider?: string;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type SetupConfigList = {
  appliedId: string;
  entries: SetupConfigEntry[];
  isManaged: boolean;
  managedConfig?: SetupBag;
  platform: SetupPlatform;
  isInternalBuild?: boolean;
};

export type SetupReadResult =
  | { ok: true; config: SetupBag }
  | { ok: false; error?: string };

export type SetupWriteResult = {
  ok: boolean;
  error?: string;
};

export type SetupExportFormat = "mobileconfig" | "reg";

export type SetupExportResult = {
  ok: boolean;
  path?: string;
  error?: string;
};

export type SetupHealthState = {
  state: string;
  provider?: string | null;
  endpoint?: string | null;
  checkedAt?: string;
  detail?: string;
  message?: string;
  deploymentMode?: string;
};

export type EgressProbeResult = {
  host: string;
  reachable: boolean;
  latencyMs?: number;
  error?: string;
};

export type McpProbeResult =
  | {
      kind: "ok";
      serverName: string;
      serverVersion?: string;
      transport?: string;
      latencyMs: number;
      tools: string[];
    }
  | { kind: "auth" }
  | {
      kind: "err";
      title: string;
      message: string;
      code?: string;
      request?: string;
      latencyMs?: number;
    };

export function normalizeMcpProbeResult(
  raw: unknown,
  fallbackServerName = "",
): McpProbeResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      kind: "err",
      title: "Probe failed",
      message: "Unexpected MCP probe response.",
    };
  }
  const rec = raw as Record<string, unknown>;
  if (rec.kind === "ok") {
    const tools = Array.isArray(rec.tools)
      ? rec.tools.filter((t): t is string => typeof t === "string")
      : [];
    const latency = typeof rec.latencyMs === "number" && Number.isFinite(rec.latencyMs) ? rec.latencyMs : 0;
    return {
      kind: "ok",
      serverName: typeof rec.serverName === "string" && rec.serverName ? rec.serverName : fallbackServerName,
      serverVersion: typeof rec.serverVersion === "string" ? rec.serverVersion : undefined,
      transport: typeof rec.transport === "string" ? rec.transport : undefined,
      latencyMs: latency,
      tools,
    };
  }
  if (rec.kind === "auth" || rec.requiresAuth === true) {
    return { kind: "auth" };
  }
  if (rec.kind === "err") {
    return {
      kind: "err",
      title: typeof rec.title === "string" && rec.title ? rec.title : "Connection failed",
      message: typeof rec.message === "string" && rec.message ? rec.message : "Unable to reach MCP server.",
      code: typeof rec.code === "string" ? rec.code : undefined,
      request: typeof rec.request === "string" ? rec.request : undefined,
      latencyMs: typeof rec.latencyMs === "number" && Number.isFinite(rec.latencyMs) ? rec.latencyMs : undefined,
    };
  }
  // Legacy fallback shape { ok, tools, error }
  if (rec.ok === true) {
    const tools = Array.isArray(rec.tools)
      ? rec.tools.filter((t): t is string => typeof t === "string")
      : [];
    return {
      kind: "ok",
      serverName: fallbackServerName,
      latencyMs: typeof rec.latencyMs === "number" && Number.isFinite(rec.latencyMs) ? rec.latencyMs : 0,
      tools,
    };
  }
  return {
    kind: "err",
    title: "Connection failed",
    message: typeof rec.error === "string" && rec.error ? rec.error : "MCP probe failed.",
  };
}

export type BootstrapHealth =
  | "ok"
  | "stale"
  | "auth"
  | "http"
  | "parse"
  | "unreachable"
  | "pending"
  | "never"
  | "degraded"
  | string;

export type BootstrapState = {
  configured: boolean;
  url?: string;
  origin?: "mdm" | "managed" | "local" | "none" | string;
  health: BootstrapHealth;
  httpStatus?: number;
  lastSyncAt?: number;
  suppliedKeys?: string[];
  suppliedValues?: Record<string, unknown>;
  detail?: string;
  pendingUserCode?: string | null;
  verificationUri?: string | null;
};

export function isMdmBootstrapOrigin(origin: string | undefined | null): boolean {
  return origin === "mdm" || origin === "managed";
}

export type BootstrapLockStateInput = {
  isManaged: boolean;
  currentId: string;
  appliedId: string;
  bootstrapState: BootstrapState | null;
  draftBag: SetupBag;
};

export type BootstrapLockState = {
  isAppliedConfig: boolean;
  hasRemoteBootstrapUrl: boolean;
  isMdmBootstrap: boolean;
  effectiveBootstrapState: BootstrapState | null;
  remoteBootstrapActive: boolean;
  bootstrapConfigured: boolean;
  lockedKeys: Set<string>;
};

/**
 * Pure mirror of official 2.31226.1 `c71860c77-D_5H5Q2a.js` bootstrap lock logic.
 * Local 3p configs without a real remote `bootstrapUrl` must never lock user fields.
 */
export function computeBootstrapLockState({
  isManaged,
  currentId,
  appliedId,
  bootstrapState,
  draftBag,
}: BootstrapLockStateInput): BootstrapLockState {
  const isAppliedConfig = !isManaged && Boolean(currentId) && currentId === appliedId;
  const trimmedStateUrl =
    typeof bootstrapState?.url === "string" ? bootstrapState.url.trim() : "";
  const hasRemoteBootstrapUrl = trimmedStateUrl.length > 0;
  const isMdmBootstrap = isMdmBootstrapOrigin(bootstrapState?.origin);

  const effectiveBootstrapState =
    (isAppliedConfig || isManaged) && hasRemoteBootstrapUrl ? bootstrapState : null;

  const draftBootstrapUrl =
    typeof draftBag.bootstrapUrl === "string" ? draftBag.bootstrapUrl.trim() : "";

  const remoteBootstrapActive = Boolean(
    effectiveBootstrapState &&
      (isMdmBootstrap ||
        (draftBag.bootstrapEnabled !== false && draftBootstrapUrl === trimmedStateUrl)) &&
      (effectiveBootstrapState.lastSyncAt !== undefined || isMdmBootstrap),
  );

  const lockedKeys = new Set<string>();
  if (remoteBootstrapActive && Array.isArray(effectiveBootstrapState?.suppliedKeys)) {
    for (const k of effectiveBootstrapState.suppliedKeys) {
      if (typeof k === "string" && k) lockedKeys.add(k);
    }
  }

  const bootstrapConfigured = Boolean(
    effectiveBootstrapState ||
      (draftBootstrapUrl.length > 0 && draftBag.bootstrapEnabled !== false),
  );

  return {
    isAppliedConfig,
    hasRemoteBootstrapUrl,
    isMdmBootstrap,
    effectiveBootstrapState,
    remoteBootstrapActive,
    bootstrapConfigured,
    lockedKeys,
  };
}

export type OrgPluginMcpServer = {
  name: string;
  transport?: string;
  command?: string;
  url?: string;
};

export type OrgPluginInfo = {
  name: string;
  version?: string;
  author?: string;
  description?: string;
  manifestStatus?: string;
  manifestDetail?: string;
  skills: string[];
  agents: string[];
  commands: string[];
  hooks: string[];
  mcpServers: OrgPluginMcpServer[];
};

export type OrgPluginScanResult = {
  dirStatus: "ok" | "missing" | "error" | string;
  dirError?: string;
  sourcePath?: string;
  entryCount: number;
  plugins: OrgPluginInfo[];
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeOrgPluginAuthor(raw: unknown): string | undefined {
  if (typeof raw === "string") return nonEmptyString(raw);
  if (!isPlainRecord(raw)) return undefined;
  const name = nonEmptyString(raw.name);
  const email = nonEmptyString(raw.email);
  if (name && email) return `${name} <${email}>`;
  return name ?? email;
}

function normalizeOrgPluginMcpServers(raw: unknown): OrgPluginMcpServer[] {
  if (raw === null || raw === undefined) return [];
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return normalizeOrgPluginMcpServers(JSON.parse(trimmed));
      } catch {
        return [{ name: trimmed }];
      }
    }
    return [{ name: trimmed }];
  }
  if (Array.isArray(raw)) {
    const out: OrgPluginMcpServer[] = [];
    for (const item of raw) {
      if (typeof item === "string") {
        const name = item.trim();
        if (name) out.push({ name });
        continue;
      }
      if (!isPlainRecord(item)) continue;
      const name = nonEmptyString(item.name);
      if (!name) continue;
      const server: OrgPluginMcpServer = { name };
      const transport = nonEmptyString(item.transport);
      const command = nonEmptyString(item.command);
      const url = nonEmptyString(item.url);
      if (transport) server.transport = transport;
      if (command) server.command = command;
      if (url) server.url = url;
      out.push(server);
    }
    return out;
  }
  if (isPlainRecord(raw)) {
    const out: OrgPluginMcpServer[] = [];
    for (const [key, val] of Object.entries(raw)) {
      const name = key.trim();
      if (!name || isForbiddenKey(name)) continue;
      const server: OrgPluginMcpServer = { name };
      if (isPlainRecord(val)) {
        const transport = nonEmptyString(val.transport);
        const command = nonEmptyString(val.command);
        const url = nonEmptyString(val.url);
        if (transport) server.transport = transport;
        if (command) server.command = command;
        if (url) server.url = url;
      }
      out.push(server);
    }
    return out;
  }
  return [];
}

function normalizeOrgPluginStringList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const out: string[] = [];
    for (const item of raw) {
      if (typeof item === "string") {
        const cleaned = item.trim();
        if (cleaned) out.push(cleaned);
      } else if (isPlainRecord(item)) {
        const named = nonEmptyString(item.name) ?? nonEmptyString(item.id) ?? nonEmptyString(item.path);
        if (named) out.push(named);
      }
    }
    return out;
  }
  if (typeof raw === "string") {
    const cleaned = raw.trim();
    return cleaned ? [cleaned] : [];
  }
  if (isPlainRecord(raw)) {
    return Object.keys(raw)
      .map((k) => k.trim())
      .filter((k) => k.length > 0 && !isForbiddenKey(k));
  }
  return [];
}

function normalizeOrgPluginInfo(raw: unknown): OrgPluginInfo | null {
  if (!isPlainRecord(raw)) return null;
  const name = nonEmptyString(raw.name);
  if (!name) return null;
  return {
    name,
    version: nonEmptyString(raw.version),
    author: normalizeOrgPluginAuthor(raw.author),
    description: nonEmptyString(raw.description),
    manifestStatus: nonEmptyString(raw.manifestStatus),
    manifestDetail: nonEmptyString(raw.manifestDetail),
    skills: normalizeOrgPluginStringList(raw.skills),
    agents: normalizeOrgPluginStringList(raw.agents),
    commands: normalizeOrgPluginStringList(raw.commands),
    hooks: normalizeOrgPluginStringList(raw.hooks),
    mcpServers: normalizeOrgPluginMcpServers(raw.mcpServers),
  };
}

/**
 * Normalizes both Desktop IPC `{ ok, error, mountPath, skipped, plugins }`
 * and official `{ dirStatus, dirError, sourcePath, entryCount, plugins }` shapes.
 */
export function normalizeOrgPluginScanResult(raw: unknown): OrgPluginScanResult | null {
  if (raw === null || raw === undefined) return null;
  if (!isPlainRecord(raw)) {
    return {
      dirStatus: "error",
      dirError: "Failed to scan plugins",
      entryCount: 0,
      plugins: [],
    };
  }
  const sourcePath = nonEmptyString(raw.mountPath) ?? nonEmptyString(raw.sourcePath);
  const plugins = Array.isArray(raw.plugins)
    ? raw.plugins
        .map((item) => normalizeOrgPluginInfo(item))
        .filter((item): item is OrgPluginInfo => item !== null)
    : [];
  const skipped = typeof raw.skipped === "number" && Number.isFinite(raw.skipped) ? raw.skipped : 0;
  const entryCount =
    typeof raw.entryCount === "number" && Number.isFinite(raw.entryCount)
      ? raw.entryCount
      : plugins.length + skipped;

  if (raw.ok === false) {
    return {
      dirStatus: "error",
      dirError: nonEmptyString(raw.error) ?? nonEmptyString(raw.dirError) ?? "Failed to scan plugins",
      sourcePath,
      entryCount,
      plugins,
    };
  }

  return {
    dirStatus: nonEmptyString(raw.dirStatus) ?? "ok",
    dirError: nonEmptyString(raw.dirError) ?? nonEmptyString(raw.error),
    sourcePath,
    entryCount,
    plugins,
  };
}

export type CredentialHelperRunResult = {
  ok: boolean;
  state: "success" | "warning" | "failed";
  at: string;
  elapsedMs: number;
  exitCode?: number;
  stdoutBytes: number;
  outputFormat: "bare-token" | "json" | "unrecognized";
  headerCount: number;
  reason?: "bad-path" | "spawn-failed" | "timed-out" | "non-zero-exit" | "empty" | string;
  parseWarnings?: string[];
  parseErrorReason?: string;
  stderrRedacted: string;
  spawnError?: string;
  helperPath: string;
};

export type TriggerBootstrapAuthResult = {
  ok: boolean;
  error?: string;
  pendingUserCode?: string | null;
  verificationUri?: string | null;
  state?: BootstrapState;
};

type RawCustom3pSetupBridge = {
  listConfigs?: () => Promise<SetupConfigList>;
  readConfig?: (id: string) => Promise<SetupReadResult>;
  writeConfig?: (id: string, config: SetupBag) => Promise<SetupWriteResult>;
  createConfig?: (input: string | { name: string; config?: SetupBag }) => Promise<SetupConfigEntry>;
  duplicateConfig?: (id: string, name?: string) => Promise<SetupConfigEntry | null>;
  renameConfig?: (id: string, name: string) => Promise<SetupConfigEntry | null>;
  deleteConfig?: (id: string) => Promise<SetupConfigList>;
  exportConfig?: (id: string, format: SetupExportFormat) => Promise<SetupExportResult>;
  setAppliedConfig?: (id: string) => Promise<boolean>;
  revealConfig?: (id: string) => Promise<boolean>;
  getConfigHealth?: () => Promise<SetupHealthState>;
  recheckConfigHealth?: () => Promise<SetupHealthState>;
  probeEgressHosts?: (hosts: string[]) => Promise<EgressProbeResult[]>;
  probeMcpServer?: (config: unknown) => Promise<McpProbeResult>;
  authorizeAndProbeMcpServer?: (config: unknown) => Promise<McpProbeResult>;
  forgetMcpOAuth?: (serverName: string) => Promise<void>;
  getInitialBootstrapStateState?: () => Promise<BootstrapState | null>;
  bootstrapState_$store$_getState?: () => Promise<BootstrapState | null>;
  bootstrapState_$store$_getStateSync?: () => BootstrapState | null;
  bootstrapState_$store$_update?: (cb: (state: BootstrapState) => void) => (() => void) | void;
  onBootstrapState_$store$_update?: (cb: (state: BootstrapState) => void) => (() => void) | void;
  triggerBootstrapAuth?: (oidcHint?: unknown) => Promise<TriggerBootstrapAuthResult>;
  relaunchApp?: () => Promise<unknown>;
  scanOrgPlugins?: () => Promise<unknown>;
};

type RawCustom3pHelperRunBridge = {
  runCredentialHelper?: (helperPath: string) => Promise<CredentialHelperRunResult>;
  getCredentialHelperLastRun?: () => Promise<CredentialHelperRunResult | null>;
};

type RawFilePickersBridge = {
  getFilePath?: (options?: unknown) => Promise<string[] | string | null>;
  getDirectoryPath?: (options?: unknown) => Promise<string[] | string | null>;
};

type RawSettingsNamespace = {
  Custom3pSetup?: RawCustom3pSetupBridge;
  Custom3pHelperRun?: RawCustom3pHelperRunBridge;
  FilePickers?: RawFilePickersBridge;
};

type RawInteractiveAuthStore = {
  getState?: () => Promise<{ pendingUserCode?: string | null } | null> | { pendingUserCode?: string | null } | null;
  onStateChange?: (cb: (state: { pendingUserCode?: string | null } | null) => void) => (() => void) | void;
};

type RawWebNamespace = {
  LocalAgentModeSessions?: {
    interactiveAuthStore?: RawInteractiveAuthStore;
    triggerInteractiveAuth?: () => Promise<unknown>;
  };
};

function settingsBridge(): RawSettingsNamespace | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { "claude.settings"?: RawSettingsNamespace })["claude.settings"];
}

function webBridge(): RawWebNamespace | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { "claude.web"?: RawWebNamespace })["claude.web"];
}

function detectPlatform(): SetupPlatform {
  if (typeof navigator === "undefined") return "darwin";
  const ua = `${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`;
  if (/win/i.test(ua)) return "win32";
  if (/linux/i.test(ua)) return "linux";
  return "darwin";
}

function firstPickedPath(result: string[] | string | null | undefined): string | null {
  if (typeof result === "string" && result.trim()) return result;
  if (Array.isArray(result) && typeof result[0] === "string" && result[0].trim()) return result[0];
  return null;
}

// Browser preview / offline fallback store (never used when real Electron preload is present)
const previewConfigs = new Map<string, { entry: SetupConfigEntry; bag: SetupBag }>([
  [
    "00000000-0000-0000-0000-000000000001",
    {
      entry: { id: "00000000-0000-0000-0000-000000000001", name: "Default", provider: "gateway" },
      bag: { inferenceProvider: "gateway" },
    },
  ],
]);
let previewAppliedId = "00000000-0000-0000-0000-000000000001";

function previewList(): SetupConfigList {
  return {
    appliedId: previewAppliedId,
    entries: [...previewConfigs.values()].map((item) => item.entry),
    isManaged: false,
    platform: detectPlatform(),
  };
}

export const setup3pBridge = {
  hasElectronBridge(): boolean {
    return Boolean(settingsBridge()?.Custom3pSetup?.listConfigs);
  },

  async listConfigs(): Promise<SetupConfigList> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.listConfigs) return api.listConfigs();
    return previewList();
  },

  async readConfig(id: string): Promise<SetupReadResult> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.readConfig) return api.readConfig(id);
    const found = previewConfigs.get(id);
    return found ? { ok: true, config: { ...found.bag } } : { ok: false, error: "config not found" };
  },

  async writeConfig(id: string, config: SetupBag): Promise<SetupWriteResult> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.writeConfig) return api.writeConfig(id, config);
    const found = previewConfigs.get(id);
    if (!found) return { ok: false, error: "config not found" };
    found.bag = { ...config };
    found.entry = {
      ...found.entry,
      provider: typeof config.inferenceProvider === "string" ? config.inferenceProvider : undefined,
    };
    return { ok: true };
  },

  async createConfig(input: string | { name: string; config?: SetupBag }): Promise<SetupConfigEntry> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.createConfig) return api.createConfig(input);
    const name = typeof input === "string" ? input : input.name;
    const bag = typeof input === "string" ? {} : input.config ?? {};
    const id = `00000000-0000-0000-0000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const entry: SetupConfigEntry = {
      id,
      name: name.trim() || "Untitled",
      provider: typeof bag.inferenceProvider === "string" ? bag.inferenceProvider : undefined,
    };
    previewConfigs.set(id, { entry, bag: { ...bag } });
    return entry;
  },

  async duplicateConfig(id: string, name?: string): Promise<SetupConfigEntry | null> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.duplicateConfig) return api.duplicateConfig(id, name);
    const source = previewConfigs.get(id);
    if (!source) return null;
    return setup3pBridge.createConfig({
      name: name ?? `${source.entry.name} copy`,
      config: { ...source.bag },
    });
  },

  async renameConfig(id: string, name: string): Promise<SetupConfigEntry | null> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.renameConfig) return api.renameConfig(id, name);
    const target = previewConfigs.get(id);
    if (!target) return null;
    target.entry = { ...target.entry, name: name.trim() || target.entry.name };
    return target.entry;
  },

  async deleteConfig(id: string): Promise<SetupConfigList> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.deleteConfig) return api.deleteConfig(id);
    if (previewConfigs.size > 1) {
      previewConfigs.delete(id);
      if (previewAppliedId === id) {
        previewAppliedId = [...previewConfigs.keys()][0] ?? previewAppliedId;
      }
    }
    return previewList();
  },

  async exportConfig(id: string, format: SetupExportFormat): Promise<SetupExportResult> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.exportConfig) return api.exportConfig(id, format);
    return { ok: false, error: "Export profile requires Claude Desktop." };
  },

  async setAppliedConfig(id: string): Promise<boolean> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.setAppliedConfig) return api.setAppliedConfig(id);
    if (!previewConfigs.has(id)) return false;
    previewAppliedId = id;
    return true;
  },

  async revealConfig(id: string): Promise<boolean> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.revealConfig) return api.revealConfig(id);
    return false;
  },

  async getConfigHealth(): Promise<SetupHealthState> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.getConfigHealth) return api.getConfigHealth();
    return { state: "not_testable", detail: "Preview mode" };
  },

  async recheckConfigHealth(): Promise<SetupHealthState> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.recheckConfigHealth) return api.recheckConfigHealth();
    return { state: "not_testable", detail: "Preview mode" };
  },

  async probeEgressHosts(hosts: string[]): Promise<EgressProbeResult[]> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.probeEgressHosts) return api.probeEgressHosts(hosts);
    return hosts.map((host) => ({
      host,
      reachable: false,
      error: "Connectivity probe unavailable outside Claude Desktop",
    }));
  },

  async probeMcpServer(config: unknown): Promise<McpProbeResult> {
    const fallbackName =
      config && typeof config === "object" && "name" in config && typeof (config as { name?: unknown }).name === "string"
        ? (config as { name: string }).name
        : "";
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.probeMcpServer) {
      return normalizeMcpProbeResult(await api.probeMcpServer(config), fallbackName);
    }
    return {
      kind: "err",
      title: "Desktop required",
      message: "MCP probe unavailable outside Claude Desktop",
    };
  },

  async authorizeAndProbeMcpServer(config: unknown): Promise<McpProbeResult> {
    const fallbackName =
      config && typeof config === "object" && "name" in config && typeof (config as { name?: unknown }).name === "string"
        ? (config as { name: string }).name
        : "";
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.authorizeAndProbeMcpServer) {
      return normalizeMcpProbeResult(await api.authorizeAndProbeMcpServer(config), fallbackName);
    }
    return {
      kind: "err",
      title: "Desktop required",
      message: "MCP authorization unavailable outside Claude Desktop",
    };
  },

  async forgetMcpOAuth(serverName: string): Promise<void> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.forgetMcpOAuth) {
      await api.forgetMcpOAuth(serverName);
    }
  },

  async getInitialBootstrapStateState(): Promise<BootstrapState | null> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.getInitialBootstrapStateState) {
      return api.getInitialBootstrapStateState();
    }
    if (api?.bootstrapState_$store$_getState) {
      return api.bootstrapState_$store$_getState();
    }
    if (api?.bootstrapState_$store$_getStateSync) {
      return api.bootstrapState_$store$_getStateSync();
    }
    return {
      configured: false,
      origin: "none",
      health: "never",
      suppliedKeys: [],
      suppliedValues: {},
    };
  },

  subscribeBootstrapState(listener: (state: BootstrapState) => void): () => void {
    const api = settingsBridge()?.Custom3pSetup;
    const subscribe = api?.onBootstrapState_$store$_update ?? api?.bootstrapState_$store$_update;
    const unsub = subscribe?.(listener);
    return () => {
      if (typeof unsub === "function") unsub();
    };
  },

  async getInteractiveAuthPendingCode(): Promise<string | null> {
    const store = webBridge()?.LocalAgentModeSessions?.interactiveAuthStore;
    if (!store?.getState) return null;
    try {
      const state = await Promise.resolve(store.getState());
      return typeof state?.pendingUserCode === "string" && state.pendingUserCode.trim()
        ? state.pendingUserCode.trim()
        : null;
    } catch {
      return null;
    }
  },

  subscribeInteractiveAuthPendingCode(listener: (code: string | null) => void): () => void {
    const store = webBridge()?.LocalAgentModeSessions?.interactiveAuthStore;
    const unsub = store?.onStateChange?.((state) => {
      const code =
        typeof state?.pendingUserCode === "string" && state.pendingUserCode.trim()
          ? state.pendingUserCode.trim()
          : null;
      listener(code);
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  },

  async triggerInteractiveAuth(): Promise<TriggerBootstrapAuthResult> {
    const interactive = webBridge()?.LocalAgentModeSessions?.triggerInteractiveAuth;
    if (interactive) {
      const res = (await interactive()) as TriggerBootstrapAuthResult | undefined;
      return res ?? { ok: true };
    }
    return { ok: false, error: "Interactive sign-in unavailable outside Claude Desktop" };
  },

  async triggerBootstrapAuth(oidcHint?: unknown): Promise<TriggerBootstrapAuthResult> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.triggerBootstrapAuth) {
      return api.triggerBootstrapAuth(oidcHint);
    }
    return { ok: false, error: "Bootstrap sign-in unavailable outside Claude Desktop" };
  },

  async relaunchApp(): Promise<void> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.relaunchApp) {
      await api.relaunchApp();
    }
  },

  async scanOrgPlugins(): Promise<OrgPluginScanResult | null> {
    const api = settingsBridge()?.Custom3pSetup;
    if (api?.scanOrgPlugins) {
      return normalizeOrgPluginScanResult(await api.scanOrgPlugins());
    }
    return null;
  },

  async runCredentialHelper(helperPath: string): Promise<CredentialHelperRunResult> {
    const helperApi = settingsBridge()?.Custom3pHelperRun;
    if (helperApi?.runCredentialHelper) {
      return helperApi.runCredentialHelper(helperPath);
    }
    return {
      ok: false,
      state: "failed",
      at: new Date().toISOString(),
      elapsedMs: 0,
      stdoutBytes: 0,
      outputFormat: "unrecognized",
      headerCount: 0,
      reason: "spawn-failed",
      stderrRedacted: "",
      spawnError: "Credential helper runner unavailable outside Claude Desktop",
      helperPath,
    };
  },

  async pickFile(options?: unknown): Promise<string | null> {
    const pickers = settingsBridge()?.FilePickers;
    if (!pickers?.getFilePath) return null;
    const result = await pickers.getFilePath(options);
    return firstPickedPath(result);
  },

  async pickFolder(options?: unknown): Promise<string | null> {
    const pickers = settingsBridge()?.FilePickers;
    if (!pickers?.getDirectoryPath) return null;
    const result = await pickers.getDirectoryPath(options);
    return firstPickedPath(result);
  },
};
