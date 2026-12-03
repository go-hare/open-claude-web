import { fakeDesktopBridge } from "./fakeDesktopBridge";
import {
  createDesktopBridgeFromOfficialNamespaces,
  createOfficialDesktopBridge,
  type RawAccountDetails,
  type RawClaudeEngineSurfaceBridge,
  type RawClaudeOfficeAddinBridge,
  type RawClaudeSettingsBridge,
  type RawClaudeSkillsBridge,
  type RawClaudeTelemetryBridge,
  type RawClaudeWebBridge,
  type RawElectronWindowBridge,
  type RawOfficialExtraNamespaces,
} from "./officialBridgeAdapter";
import type { DesktopBridge } from "./types";

declare global {
  interface Window {
    claudeDesktopBridge?: DesktopBridge;
    "claude.web"?: RawClaudeWebBridge;
    "claude.settings"?: RawClaudeSettingsBridge;
    "claude.officeAddin"?: RawClaudeOfficeAddinBridge;
    "electron_window"?: RawElectronWindowBridge;
    "claude.engineSurface"?: RawClaudeEngineSurfaceBridge;
    "claude.skills"?: RawClaudeSkillsBridge;
    "claude.telemetry"?: RawClaudeTelemetryBridge;
    /**
     * Official mainView preload (`claudeAppSettings.filePickers.getPathForFile`).
     * Qj `io` / index `r2` — Electron `webUtils.getPathForFile`.
     */
    claudeAppSettings?: {
      filePickers?: {
        getPathForFile?: (file: File) => string;
      };
    };
    process?: {
      platform?: string;
      versions?: Record<string, string | undefined>;
    };
  }
}

const runtimeWindow = typeof window !== "undefined" ? window : undefined;
const runtimeUserAgent = typeof navigator !== "undefined" ? navigator.userAgent : "";
const officialWebBridge = runtimeWindow?.["claude.web"];
const isElectronRenderer =
  Boolean(runtimeWindow?.process?.versions?.electron)
  || /\bElectron\//.test(runtimeUserAgent);

export const desktopBridgeMode = officialWebBridge
  ? "official"
  : runtimeWindow?.claudeDesktopBridge
    ? "custom"
    : isElectronRenderer
      ? "missing"
      : "fake";

export const isDesktopBridgeMissingInElectron = desktopBridgeMode === "missing";

export const desktopBridge: DesktopBridge = runtimeWindow?.claudeDesktopBridge
  ?? (officialWebBridge
    ? createDesktopBridgeFromOfficialNamespaces(
        officialWebBridge,
        runtimeWindow?.["claude.settings"],
        runtimeWindow?.["claude.officeAddin"],
        {
          electronWindow: runtimeWindow?.["electron_window"],
          engineSurface: runtimeWindow?.["claude.engineSurface"],
          skills: runtimeWindow?.["claude.skills"],
          telemetry: runtimeWindow?.["claude.telemetry"],
        },
      )
    : fakeDesktopBridge);

export {
  createDesktopBridgeFromOfficialNamespaces,
  createOfficialDesktopBridge,
};

export {
  getDesktopBootSnapshot,
  getDesktopDeviceClass,
  getDesktopManagedConfig,
  getDesktopPreferredLanguages,
  type DesktopBootGlobalSource,
  type DesktopBootSnapshot,
  type DesktopDeviceClass,
} from "./desktopBootGlobals";

export type {
  AuthorizeDirectMcpResult,
  BrowserUseBridge,
  BundledSkillRecord,
  ChatMessage,
  CodeStats,
  ConnectedBrowser,
  ConnectedOfficeFile,
  ContextUsage,
  CoworkMessageEnvelope,
  CoworkSessionSnapshot,
  CoworkSessionsBridge,
  CoworkSpaceSummary,
  CoworkMountedProject,
  DirectMcpServerStatus,
  EngineSurfaceBridge,
  SpaceFolderEntry,
  DesktopBridge,
  DesktopPreferences,
  CreateScheduledTaskInput,
  EffortLevel,
  FileSystemBridge,
  LocalEnvironmentVariables,
  LocalSessionEnvironmentBridge,
  LocalSessionsBridge,
  PermissionMode,
  ProjectFileListIfChangedResult,
  ProjectFileListResult,
  ResourcesBridge,
  ScheduledTaskSummary,
  SendMessageInput,
  SessionSummary,
  SkillsBridge,
  TelemetryBridge,
  WindowBridge,
  WindowManagerBridge,
  WorkspaceTrustResult,
  WorkspaceContext,
  WorkspaceSshConfig,
} from "./types";

export type {
  RawAccountDetails,
  RawClaudeEngineSurfaceBridge,
  RawClaudeSkillsBridge,
  RawClaudeTelemetryBridge,
  RawClaudeWebBridge,
  RawElectronWindowBridge,
  RawOfficialExtraNamespaces,
};
