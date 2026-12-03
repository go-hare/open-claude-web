import type {
  AuthorizeDirectMcpResult,
  BundledSkillRecord,
  ChatMessage,
  CodeStats,
  CoworkSpaceSummary,
  ConnectedBrowser,
  ConnectedOfficeFile,
  ContextUsage,
  CoworkDetectedFile,
  CoworkMountedProject,
  CoworkMessageEnvelope,
  CoworkSessionSnapshot,
  CoworkSessionsBridge,
  CreateScheduledTaskInput,
  DesktopBridge,
  DesktopPreferences,
  DiffFileContentResult,
  DirectMcpServerStatus,
  EngineSurfaceBridge,
  OfficialGitDiffComparison,
  GitCommandResult,
  GetSupportedCommandsRequest,
  LocalAgentCatalogRow,
  LocalSessionsBridge,
  LocalFileEntry,
  LocalFileReadResult,
  ProjectFileListIfChangedResult,
  ProjectFileListResult,
  ScheduledTaskSummary,
  ShellPtyEvent,
  ShellPtyStartResult,
  SessionSummary,
  SkillsBridge,
  SlashCommand,
  StartSessionInput,
  TelemetryBridge,
  WindowManagerBridge,
  WorkspaceTrustResult,
  WorkspaceContext,
  WorkspaceSshConfig,
  WriteSessionFileResult,
  OfficialChangeCwdResult,
} from "./types";
import { buildOfficialCoworkSendMessageArgs } from "./coworkSendMessageContract";
import { createMessageUuid } from "./messageUuid";

type RemoveListener = () => void;
type RawEventSubscription = (listener: (event: unknown) => void) => RemoveListener;

type RawLocalSessionsBridge = {
  getAll?: (...args: unknown[]) => Promise<unknown[]>;
  addFolderToSession?: (id: string, folder: string) => Promise<unknown>;
  addTrustedFolder?: (folder: string) => Promise<unknown>;
  clearSession?: (id: string) => Promise<unknown>;
  getCodeStats?: () => Promise<unknown>;
  getContextUsage?: (id: string) => Promise<unknown>;
  getDefaultEffort?: () => Promise<unknown>;
  getDefaultPermissionMode?: (cwd?: string) => Promise<unknown>;
  getDetectedProjects?: () => Promise<unknown[]>;
  getDiffFileContent?: (idOrCwd: string, mergeBase: string, filePath: string, previousFilePath?: string) => Promise<unknown>;
  getEffort?: (id: string) => Promise<unknown>;
  /** Official get_settings applied probe for new-session / cold catalog ladder. */
  getEffortCatalogDefaults?: (model?: string) => Promise<unknown>;
  getSession?: (id: string, options?: Record<string, unknown>) => Promise<unknown | null>;
  getSessionsForScheduledTask?: (taskId: string) => Promise<unknown[]>;
  getTranscript?: (id: string) => Promise<unknown[]>;
  getTranscriptPage?: (
    id: string,
    beforeUuid?: string,
    limit?: number,
  ) => Promise<unknown>;
  getGitInfo?: (idOrCwd: string) => Promise<unknown>;
  getGitDiff?: (idOrCwd: string, base?: string) => Promise<unknown>;
  getGitDiffStats?: (idOrCwd: string, base?: string) => Promise<unknown>;
  getMergeBase?: (idOrCwd: string, base?: string) => Promise<unknown>;
  getLocalBranches?: (idOrCwd: string) => Promise<unknown>;
  getPrStateForBranch?: (idOrCwd: string, branch?: string) => Promise<unknown>;
  getPrChecks?: (idOrCwd: string, prNumberOrBranch?: string | number) => Promise<unknown>;
  getPrDetails?: (idOrCwd: string, prNumberOrBranch?: string | number) => Promise<unknown>;
  generateLocalPrContent?: (idOrCwd: string) => Promise<unknown>;
  createLocalPr?: (idOrCwd: string, title?: string, body?: string, options?: Record<string, unknown>) => Promise<unknown>;
  ensureBranchPushed?: (idOrCwd: string) => Promise<unknown>;
  commitAllChanges?: (idOrCwd: string, message?: string) => Promise<unknown>;
  isWorkingTreeDirty?: (idOrCwd: string) => Promise<unknown>;
  checkGhAvailable?: (idOrCwd?: string) => Promise<unknown>;
  installGh?: () => Promise<unknown>;
  summarizeSession?: (id: string) => Promise<unknown>;
  startSideChat?: (id: string) => Promise<unknown>;
  sendSideChatMessage?: (id: string, text: string) => Promise<unknown>;
  stopSideChat?: (id: string) => Promise<unknown>;
  getPrReviewComments?: (cwd: string, prNumber: number, repo?: string) => Promise<unknown>;
  summarizeTranscript?: (id: string, transcript: string) => Promise<unknown>;
  stopSessionSummary?: (id: string) => Promise<unknown>;
  refreshSessionTitle?: (id: string) => Promise<unknown>;
  isFolderTrusted?: (folder: string) => Promise<unknown>;
  mcpCallTool?: (serverName: string, toolName: string, input?: Record<string, unknown>) => Promise<unknown>;
  checkRemoteTrust?: (sshConfig: unknown, folder: string) => Promise<unknown>;
  checkTrust?: (folder: string) => Promise<unknown>;
  getSSHConfigs?: () => Promise<unknown>;
  setSSHConfigs?: (configs: unknown[]) => Promise<unknown>;
  listSSHDirectory?: (sshConfig: unknown, remotePath?: string) => Promise<unknown>;
  testSSHConnection?: (hostOrConfig: unknown) => Promise<unknown>;
  ensureSSHConnected?: (hostOrConfig: unknown) => Promise<unknown>;
  saveTrust?: (folder: string) => Promise<unknown>;
  openInEditor?: (target: string, editor?: unknown, line?: number, column?: number) => Promise<unknown>;
  getPermissionMode?: (id: string) => Promise<unknown>;
  getAgents?: () => Promise<unknown>;
  getSupportedCommands?: (request?: GetSupportedCommandsRequest) => Promise<unknown>;
  getWorkingTreeStatus?: (idOrCwd: string) => Promise<unknown>;
  launchUltrareview?: (idOrCwd: string, options?: unknown) => Promise<unknown>;
  readFileAtCwd?: (idOrCwd: string, filePath: string) => Promise<unknown>;
  readSessionFile?: (id: string, filePath: string) => Promise<unknown>;
  readSessionImageAsDataUrl?: (id: string, filePath: string) => Promise<unknown>;
  getSessionImageStreamUrl?: (id: string, filePath: string) => Promise<unknown>;
  getSessionMediaStreamUrl?: (id: string, filePath: string) => Promise<unknown>;
  readSessionMediaAsDataUrl?: (id: string, filePath: string) => Promise<unknown>;
  pickSessionFile?: (id: string) => Promise<unknown>;
  pickFileAtCwd?: (idOrCwd: string) => Promise<unknown>;
  listSessionDirectory?: (id: string, relative?: string) => Promise<unknown>;
  writeSessionFile?: (id: string, filePath: string, contents: string, expectedHash?: string) => Promise<unknown>;
  respondToToolPermission?: (requestId: string, decision: "always" | "deny" | "once", updatedInput?: unknown) => Promise<unknown>;
  /** Official Yxi: directory_servers_* reverse-RPC reply. */
  respondDirectoryServers?: (requestId: string, servers: unknown[]) => Promise<unknown>;
  /** Official Jxi: slash_menu / addable_skills reverse-RPC reply. */
  respondSlashMenuSkills?: (requestId: string, skillsJson: string) => Promise<unknown>;
  /** Official jxi: plugins_search reverse-RPC reply. */
  respondPluginSearch?: (requestId: string, resultsJson: string) => Promise<unknown>;
  setEffort?: (id: string, effort: string) => Promise<unknown>;
  setFastMode?: (id: string, enabled: boolean) => Promise<unknown>;
  setMcpServers?: (id: string, mcpServers: unknown) => Promise<unknown>;
  setModel?: (id: string, model: string) => Promise<unknown>;
  setPermissionMode?: (id: string, mode: string) => Promise<unknown>;
  updateSession?: (id: string, patch: Record<string, unknown>) => Promise<unknown>;
  changeCwd?: (id: string, cwd: string, trustAccepted?: boolean, trustedDirectory?: string) => Promise<unknown>;
  startShellPty?: (sessionId: string, cols?: number, rows?: number) => Promise<unknown>;
  interrupt?: (id: string) => Promise<unknown>;
  stop?: (id: string) => Promise<unknown>;
  stopShellPty?: (sessionId: string) => Promise<unknown>;
  stopTask?: (sessionId: string, taskId: string) => Promise<unknown>;
  writeShellPty?: (sessionId: string, data: string) => Promise<unknown>;
  resizeShellPty?: (sessionId: string, cols: number, rows: number) => Promise<unknown>;
  getShellPtyBuffer?: (sessionId: string) => Promise<unknown>;
  getTranscriptFeedback?: (id: string) => Promise<unknown>;
  start?: (input?: Record<string, unknown>) => Promise<unknown>;
  sendMessage?: (...args: unknown[]) => Promise<unknown>;
  cancelQueuedMessage?: (id: string, uuid: string) => Promise<unknown>;
  /** Official cef1 reorderQueued(sessionId, uuid, overUuid). */
  reorderQueuedMessage?: (id: string, uuid: string, overUuid: string) => Promise<unknown>;
  /** asar promoteQueuedMessage — priority "next", or park while stdin is discarded. */
  promoteQueuedMessage?: (id: string, uuid: string) => Promise<unknown>;
  /** asar sendSteeredNow — re-send a pending echo at priority "now". Not an interrupt. */
  sendSteeredNow?: (id: string, uuid: string) => Promise<unknown>;
  forkSession?: (id: string, messageId?: string) => Promise<unknown>;
  setManualKeepAwake?: (id: string, enabled: boolean) => Promise<unknown>;
  rewind?: (id: string, messageId?: string) => Promise<unknown>;
  setFocusedSession?: (id: string | null) => Promise<unknown>;
  submitFeedback?: (input?: unknown) => Promise<unknown>;
  submitTranscriptFeedback?: (sessionIdOrInput: unknown, input?: unknown) => Promise<unknown>;
  archive?: (id: string, options?: { cleanupWorktree?: boolean }) => Promise<unknown>;
  unarchive?: (id: string) => Promise<unknown>;
  delete?: (id: string) => Promise<unknown>;
  /** Official CT.getUncommittedChanges — porcelain lines (string[]) for $Yt. */
  getUncommittedChanges?: (idOrCwd: string) => Promise<unknown>;
  searchSessions?: (query: string, options?: Record<string, unknown>) => Promise<unknown[]>;
  onEvent?: RawEventSubscription;
  onOnEvent?: RawEventSubscription;
  onToolPermissionRequest?: RawEventSubscription;
  onOnToolPermissionRequest?: RawEventSubscription;
  /** Residual Direct MCP (custom3p URL remotes) — not Anthropic login. */
  getDirectMcpServerStatuses?: () => Promise<unknown>;
  authorizeDirectMcpServer?: (name: string) => Promise<unknown>;
  disconnectDirectMcpServer?: (name: string) => Promise<unknown>;
  onDirectMcpServerStatusesChanged?: RawEventSubscription;
  onOnDirectMcpServerStatusesChanged?: RawEventSubscription;
  listLocalSkills?: () => Promise<unknown>;
  saveLocalSkill?: (
    name: string,
    description: string,
    skillMd: string,
    overwrite: boolean,
  ) => Promise<unknown>;
  setLocalSkillEnabled?: (skillId: string, enabled: boolean) => Promise<unknown>;
  deleteLocalSkill?: (skillId: string) => Promise<unknown>;
  getLocalSkillFiles?: (skillId: string) => Promise<unknown>;
  revealLocalSkill?: (skillId: string) => Promise<unknown>;
  syncSkills?: () => Promise<unknown>;
};

type CoworkQueryBridge = Pick<CoworkSessionsBridge,
  | "list" | "getSessionsForScheduledTask" | "getCodeStats" | "getContextUsage"
  | "getDefaultEffort" | "getDefaultPermissionMode" | "getDetectedProjects"
  | "getDiffFileContent" | "getEffort" | "getEffortCatalogDefaults" | "getGitInfo" | "getGitDiff"
  | "getGitDiffStats" | "getMergeBase" | "getLocalBranches" | "checkRemoteTrust" | "checkTrust"
  | "isFolderTrusted" | "saveTrust" | "addTrustedFolder" | "openInEditor" | "getPermissionMode" | "getAgents" | "getSupportedCommands"
  | "getWorkingTreeStatus"
>;
type CoworkFileBridge = Pick<CoworkSessionsBridge,
  | "clearSession" | "launchUltrareview" | "readFileAtCwd" | "readSessionFile"
  | "readSessionImageAsDataUrl" | "getSessionImageStreamUrl" | "getSessionMediaStreamUrl" | "readSessionMediaAsDataUrl" | "pickSessionFile" | "pickFileAtCwd" | "writeSessionFile"
>;
type CoworkMutationBridge = Pick<CoworkSessionsBridge,
  | "addFolderToSession" | "respondToToolPermission" | "respondDirectoryServers"
  | "respondSlashMenuSkills" | "respondPluginSearch"
  | "setEffort" | "setFastMode" | "setMcpServers"
  | "setModel" | "setPermissionMode" | "updateSession" | "startShellPty" | "stop"
  | "stopShellPty" | "stopTask" | "writeShellPty" | "resizeShellPty" | "getShellPtyBuffer"
>;
type CoworkLifecycleBridge = Pick<CoworkSessionsBridge,
  | "getTranscriptFeedback" | "onShellPtyEvent" | "start" | "sendMessage" | "cancelQueuedMessage"
  | "forkSession"
  | "rewind" | "create" | "archive" | "delete" | "setFocusedSession" | "submitFeedback"
  | "submitTranscriptFeedback" | "onEvent"
>;

type RawScheduledTasksBridge = {
  getAllScheduledTasks?: () => Promise<unknown[]>;
  getScheduledTaskFileContent?: (id: string) => Promise<unknown>;
  updateScheduledTaskFileContent?: (id: string, content: string) => Promise<unknown>;
  updateScheduledTaskStatus?: (id: string, status: string) => Promise<unknown>;
  /** Host: updateScheduledTask(id, patch). Residual single-object form also accepted. */
  updateScheduledTask?: (idOrInput: string | Record<string, unknown>, input?: Record<string, unknown>) => Promise<unknown>;
  createScheduledTask?: (input: CreateScheduledTaskInput) => Promise<unknown>;
  /** Official jT.removeApprovedPermission(taskId, toolName). */
  removeApprovedPermission?: (id: string, toolName: string) => Promise<unknown>;
  /** Official jT.clearChromePermissions(taskId). */
  clearChromePermissions?: (id: string) => Promise<unknown>;
  onScheduledTaskEvent?: RawEventSubscription;
  onOnScheduledTaskEvent?: RawEventSubscription;
};

type RawCoworkSpacesBridge = {
  getAllSpaces?: () => Promise<unknown[]>;
  getSpace?: (spaceId: string) => Promise<unknown>;
  createSpace?: (input: { name: string; instructions?: string }) => Promise<unknown>;
  updateSpace?: (spaceId: string, input: Record<string, unknown>) => Promise<unknown>;
  createSpaceFolder?: (location: string, name: string) => Promise<unknown>;
  addFolderToSpace?: (spaceId: string, folderPath: string) => Promise<unknown>;
  removeFolderFromSpace?: (spaceId: string, folderPath: string) => Promise<unknown>;
  addLinkToSpace?: (spaceId: string, link: unknown) => Promise<unknown>;
  removeLinkFromSpace?: (spaceId: string, link: unknown) => Promise<unknown>;
  /** Official residual gT.copyFilesToSpaceFolder(spaceId, filePaths). */
  copyFilesToSpaceFolder?: (spaceId: string, filePaths: string[]) => Promise<unknown>;
  /** Official residual gT.getAutoMemoryDir(spaceId) — ce283 Aa. */
  getAutoMemoryDir?: (spaceId: string) => Promise<unknown>;
  /**
   * Official residual gT.listFolderContents(spaceId, folderPath).
   * Some hosts only take folderPath as the first arg.
   */
  listFolderContents?: (spaceIdOrPath: string, folderPath?: string) => Promise<unknown>;
  onOnSpaceEvent?: RawEventSubscription;
  onSpaceEvent?: RawEventSubscription;
};

type RawLocalSessionEnvironmentBridge = {
  get?: () => Promise<unknown>;
  save?: (env: Record<string, string>) => Promise<unknown>;
};

type RawCoworkArtifactsBridge = {
  getAllArtifacts?: () => Promise<unknown>;
  getArtifactMetadata?: (artifactId: string) => Promise<unknown>;
  getArtifactIndexHtmlPath?: (artifactId: string) => Promise<unknown>;
  getArtifactThumbnail?: (artifactId: string) => Promise<unknown>;
  showArtifact?: (artifactId: string, bounds: unknown, version?: number) => Promise<unknown>;
  hideArtifact?: () => Promise<unknown>;
  reloadArtifactView?: () => Promise<unknown>;
  parkAndCaptureArtifact?: (bounds: unknown) => Promise<unknown>;
  deleteArtifact?: (artifactId: string, removeFiles?: boolean) => Promise<unknown>;
  restoreArtifactVersion?: (artifactId: string, version: number) => Promise<unknown>;
  setArtifactStarred?: (artifactId: string, starred: boolean) => Promise<unknown>;
  isSharingEnabled?: () => Promise<unknown>;
  shareArtifact?: (artifactId: string) => Promise<unknown>;
  unshareArtifact?: (artifactId: string) => Promise<unknown>;
  importArtifact?: (sharedUuid: string) => Promise<unknown>;
  printArtifactToPdf?: () => Promise<unknown>;
  onArtifactsChanged?: (listener: () => void) => () => void;
  onOnArtifactsChanged?: (listener: () => void) => () => void;
};

type RawCoworkFilePreviewBridge = {
  hide?: () => Promise<unknown>;
  isEnabled?: () => Promise<unknown>;
  isVmReady?: () => Promise<unknown>;
  parkAndCapture?: (bounds: { x: number; y: number; width: number; height: number }) => Promise<unknown>;
  show?: (sessionId: string, encodedPath: string, bounds: { x: number; y: number; width: number; height: number }) => Promise<unknown>;
};

type RawFileSystemBridge = {
  browseFiles?: (options?: unknown) => Promise<unknown>;
  browseFolder?: (options?: unknown, defaultPath?: unknown) => Promise<unknown>;
  getSystemPath?: (name: string) => Promise<unknown>;
  listFilesInFolder?: (...args: unknown[]) => Promise<unknown>;
  openLocalFile?: (...args: unknown[]) => Promise<unknown>;
  readLocalFile?: (...args: unknown[]) => Promise<unknown>;
  showInFolder?: (...args: unknown[]) => Promise<unknown>;
  writeLocalFile?: (...args: unknown[]) => Promise<unknown>;
};

type RawOpenDocumentsBridge = {
  getOpenDocuments?: () => Promise<unknown>;
  readOpenDocumentAsBase64?: (idOrPath: string) => Promise<unknown>;
};

type RawStoreBridge<TState> = {
  getState?: () => Promise<TState>;
  getStateSync?: () => TState;
  onStateChange?: (listener: (state: TState) => void) => RemoveListener;
};

type RawOfficeAddinFilesBridge = {
  connectedFilesState_$store$_getState?: () => Promise<unknown>;
  connectedFilesState_$store$_getStateSync?: () => unknown;
  connectedFilesState_$store$_update?: RawEventSubscription;
  focusFile?: (fileIdOrPath: string) => Promise<unknown>;
  getConnectedFiles?: () => Promise<unknown>;
  isFeatureEnabled?: () => Promise<unknown>;
  onAddinNeedsContext?: RawEventSubscription;
  onConnectedFilesState_$store$_update?: RawEventSubscription;
  onFileAdded?: RawEventSubscription;
  onFileRemoved?: RawEventSubscription;
  onFileStateChanged?: RawEventSubscription;
  selectFile?: (fileIdOrPath: string) => Promise<unknown>;
  updateActiveConversationSummary?: (...args: unknown[]) => Promise<unknown>;
};

export type RawClaudeOfficeAddinBridge = {
  OfficeAddinFiles?: RawOfficeAddinFilesBridge;
};

export type RawBrowserNavigationState = {
  url?: string;
  canGoBack?: boolean;
  canGoForward?: boolean;
};

export type RawClaudeWebBridge = {
  Account?: {
    setAccountDetails?: (details: RawAccountDetails) => Promise<unknown>;
  };
  LocalSessions?: RawLocalSessionsBridge;
  LocalAgentModeSessions?: RawLocalSessionsBridge;
  LocalSessionEnvironment?: RawLocalSessionEnvironmentBridge;
  CCDScheduledTasks?: RawScheduledTasksBridge;
  CoworkScheduledTasks?: RawScheduledTasksBridge;
  CoworkSpaces?: RawCoworkSpacesBridge;
  CoworkFilePreview?: RawCoworkFilePreviewBridge;
  CoworkArtifacts?: RawCoworkArtifactsBridge;
  FileSystem?: RawFileSystemBridge;
  OpenDocuments?: RawOpenDocumentsBridge;
  /** Official Le — mention / content search for Files (browser) pane XC. */
  Resources?: {
    fetchMentionOptions?: (query: string, kind?: string) => Promise<unknown>;
    listProjectFiles?: (query?: string) => Promise<unknown>;
    searchFileContents?: (query: string, limit?: number) => Promise<unknown>;
    setFocusedCwd?: (cwd: string | null) => Promise<unknown>;
    getProjectFileList?: (cwd?: string) => Promise<unknown>;
    getProjectFileListIfChanged?: (knownVersion: string | number, cwd?: string) => Promise<unknown>;
    searchFileContentsWithOptions?: (query: string, options?: Record<string, unknown>) => Promise<unknown>;
    setFocusedSshTarget?: (target: Record<string, unknown> | null) => Promise<unknown>;
    hideFindInPageOverlay?: () => Promise<unknown>;
  };
  /** Official lr — FramebufferPreview for YR Screen / AN pane. */
  FramebufferPreview?: {
    attach?: (...args: unknown[]) => Promise<unknown>;
    detach?: (...args: unknown[]) => Promise<unknown>;
    listSources?: (...args: unknown[]) => Promise<unknown>;
    onSessionFatal?: (listener: (...args: unknown[]) => void) => () => void;
    onSessionResized?: (listener: (...args: unknown[]) => void) => () => void;
    sessionFatal?: (listener: (...args: unknown[]) => void) => () => void;
    sessionResized?: (listener: (...args: unknown[]) => void) => () => void;
    requestFramePort?: (...args: unknown[]) => Promise<unknown>;
    sendKey?: (...args: unknown[]) => Promise<unknown>;
    sendPointer?: (...args: unknown[]) => Promise<unknown>;
    sendScroll?: (...args: unknown[]) => Promise<unknown>;
    setStreamHints?: (...args: unknown[]) => Promise<unknown>;
  };
  WindowControl?: {
    close?: () => Promise<unknown>;
    dockPopout?: () => Promise<unknown>;
    getAlwaysOnTop?: () => Promise<unknown>;
    openPopout?: (entry: unknown) => Promise<unknown>;
    setAlwaysOnTop?: (on: boolean) => Promise<unknown>;
    show?: () => Promise<unknown>;
    setModalScrimActive?: (active: boolean) => Promise<unknown>;
    reportModalScrim?: (id: string, active: boolean) => Promise<unknown>;
    reportFrameLayout?: (layout: Record<string, unknown>) => Promise<unknown>;
    reportSidebarPlaceholder?: (state: Record<string, unknown>) => Promise<unknown>;
  };
  BrowserNavigation?: {
    goBack?: () => Promise<unknown>;
    goForward?: () => Promise<unknown>;
    reportNavigationState?: () => Promise<unknown>;
    requestMainMenuPopup?: () => Promise<unknown>;
    navigationStateStore?: RawStoreBridge<RawBrowserNavigationState>;
  };
  WindowState?: {
    getFullscreen?: () => Promise<unknown>;
    getZoomFactor?: () => Promise<unknown>;
    /** Preload may expose either raw event name or on* alias (expose.ts officialEventAlias). */
    fullscreenChanged?: (listener: (...args: unknown[]) => void) => () => void;
    onFullscreenChanged?: (listener: (...args: unknown[]) => void) => () => void;
    zoomFactorChanged?: (listener: (...args: unknown[]) => void) => () => void;
    onZoomFactorChanged?: (listener: (...args: unknown[]) => void) => () => void;
    epitaxyPopoutDocked?: (listener: (...args: unknown[]) => void) => () => void;
    onEpitaxyPopoutDocked?: (listener: (...args: unknown[]) => void) => () => void;
  };
  /**
   * Official _T = globalThis["claude.web"]?.CustomPlugins
   * (O8t listLocalOrgPlugins + L8t listMarketplaces / listAvailablePlugins).
   */
  CustomPlugins?: {
    addMarketplace?: (...args: unknown[]) => Promise<unknown>;
    installLocalOrgPlugin?: (
      pluginName: string,
    ) => Promise<{ error?: string; pluginId?: string; success: boolean }>;
    installPlugin?: (...args: unknown[]) => Promise<unknown>;
    listAvailablePlugins?: (...args: unknown[]) => Promise<unknown>;
    listLocalOrgPlugins?: () => Promise<unknown>;
    listMarketplaces?: (...args: unknown[]) => Promise<unknown>;
    refreshMarketplace?: (...args: unknown[]) => Promise<unknown>;
    removeMarketplace?: (...args: unknown[]) => Promise<unknown>;
    uninstallPlugin?: (...args: unknown[]) => Promise<unknown>;
  };
  /** Official kT = globalThis["claude.web"]?.LocalPlugins (JZ / S7t uX uploadPlugin). */
  LocalPlugins?: {
    deletePlugin?: (...args: unknown[]) => Promise<unknown>;
    getPlugins?: (...args: unknown[]) => Promise<unknown>;
    setPluginEnabled?: (...args: unknown[]) => Promise<unknown>;
    uploadPlugin?: (...args: unknown[]) => Promise<unknown>;
  };
};

export type RawAccountDetails = {
  accountTaggedId?: string;
  accountUuid?: string;
  displayName?: string;
  emailAddress?: string;
  fullName?: string;
  /** Official Gns footer · org segment — memberships[0].organization.name */
  organizationName?: string;
  hasWiggle: boolean;
  isLoggedOut: boolean;
  isRaven: boolean;
};

export type RawClaudeSettingsBridge = {
  AppPreferences?: {
    getPreferences?: () => Promise<Record<string, unknown>>;
    setPreference?: (key: string, value: unknown) => Promise<unknown>;
    preferencesChanged?: (listener: (preferences: Record<string, unknown>) => void) => RemoveListener;
    onPreferencesChanged?: (listener: (preferences: Record<string, unknown>) => void) => RemoveListener;
  };
  AppFeatures?: {
    getSupportedFeatures?: () => Promise<unknown>;
  };
  GlobalShortcut?: {
    getGlobalShortcut?: () => Promise<unknown>;
    setGlobalShortcut?: (accelerator: string | null) => Promise<unknown>;
    globalShortcutChange?: (listener: (accelerator: string | null) => void) => RemoveListener;
    onGlobalShortcutChange?: (listener: (accelerator: string | null) => void) => RemoveListener;
  };
  Startup?: {
    isStartupOnLoginEnabled?: () => Promise<unknown>;
    setStartupOnLoginEnabled?: (enabled: boolean) => Promise<unknown>;
    isMenuBarEnabled?: () => Promise<unknown>;
    setMenuBarEnabled?: (enabled: boolean) => Promise<unknown>;
  };
  FilePickers?: {
    getDirectoryPath?: (options?: unknown) => Promise<string[]>;
  };
};

export type RawWindowManagerBridge = {
  RegisterWindow?: (...args: unknown[]) => Promise<unknown>;
  UnregisterWindow?: (windowId: string) => Promise<unknown>;
  UpdateWindow?: (windowId: string, patch: Record<string, unknown>) => Promise<unknown>;
  DestroyWindow?: (windowId: string) => Promise<unknown>;
  WindowAction?: (windowId: string, action: string, payload?: unknown) => Promise<unknown>;
  GetWindowState?: (windowId?: string) => Promise<unknown>;
  WindowEvent?: RawEventSubscription;
  registerWindow?: (...args: unknown[]) => Promise<unknown>;
  unregisterWindow?: (windowId: string) => Promise<unknown>;
  updateWindow?: (windowId: string, patch: Record<string, unknown>) => Promise<unknown>;
  destroyWindow?: (windowId: string) => Promise<unknown>;
  windowAction?: (windowId: string, action: string, payload?: unknown) => Promise<unknown>;
  getWindowState?: (windowId?: string) => Promise<unknown>;
  windowEvent?: RawEventSubscription;
  onWindowEvent?: RawEventSubscription;
};

export type RawElectronWindowBridge = {
  WindowManager?: RawWindowManagerBridge;
};

export type RawEngineSurfaceBridge = {
  isAvailable?: () => boolean;
  uiRender?: (...args: unknown[]) => Promise<unknown>;
  uiPress?: (...args: unknown[]) => Promise<unknown>;
  uiInput?: (...args: unknown[]) => Promise<unknown>;
  uiSelect?: (...args: unknown[]) => Promise<unknown>;
  uiPromptEdit?: (...args: unknown[]) => Promise<unknown>;
};

export type RawClaudeEngineSurfaceBridge = {
  EngineSurface?: RawEngineSurfaceBridge;
};

export type RawClaudeTelemetryBridge = {
  RendererMemoryReporter?: {
    report?: (...args: unknown[]) => Promise<unknown> | unknown;
  };
  PrintCallReporter?: {
    report?: (...args: unknown[]) => Promise<unknown> | unknown;
  };
  reportRendererMemory?: (...args: unknown[]) => Promise<unknown> | unknown;
  reportPrintCall?: (...args: unknown[]) => Promise<unknown> | unknown;
  Telemetry?: {
    reportRendererMemory?: (...args: unknown[]) => Promise<unknown> | unknown;
    reportPrintCall?: (...args: unknown[]) => Promise<unknown> | unknown;
  };
};

export type RawSkillsBridge = {
  listSkills?: () => Promise<unknown>;
  listBundledSkills?: () => Promise<unknown>;
  getSkillFiles?: (skillRef: string) => Promise<unknown>;
};

export type RawClaudeSkillsBridge = {
  Skills?: RawSkillsBridge;
};

export type RawOfficialExtraNamespaces = {
  electronWindow?: RawElectronWindowBridge;
  engineSurface?: RawClaudeEngineSurfaceBridge;
  skills?: RawClaudeSkillsBridge;
  telemetry?: RawClaudeTelemetryBridge;
};

const emptyWorkspace: WorkspaceContext = {
  mode: "local",
  projectName: "local",
  branchName: "main",
  hasWorktree: false,
};

function resolveExtraNamespaces(extra?: RawOfficialExtraNamespaces): RawOfficialExtraNamespaces {
  if (extra !== undefined) return extra;
  if (typeof window === "undefined") return {};
  const win = window as unknown as {
    electron_window?: RawElectronWindowBridge;
    "claude.engineSurface"?: RawClaudeEngineSurfaceBridge;
    "claude.skills"?: RawClaudeSkillsBridge;
    "claude.telemetry"?: RawClaudeTelemetryBridge;
  };
  return {
    electronWindow: win.electron_window,
    engineSurface: win["claude.engineSurface"],
    skills: win["claude.skills"],
    telemetry: win["claude.telemetry"],
  };
}

export function createDesktopBridgeFromOfficialNamespaces(
  web: RawClaudeWebBridge,
  settings?: RawClaudeSettingsBridge,
  officeAddin?: RawClaudeOfficeAddinBridge,
  extra?: RawOfficialExtraNamespaces,
): DesktopBridge {
  const namespaces = resolveExtraNamespaces(extra);
  return {
    LocalSessions: createLocalSessionsBridge(web.LocalSessions, "code"),
    LocalAgentModeSessions: createCoworkSessionsBridge(web.LocalAgentModeSessions),
    LocalSessionEnvironment: createLocalSessionEnvironmentBridge(web.LocalSessionEnvironment),
    BrowserUse: createBrowserUseBridge(web.LocalAgentModeSessions, settings?.AppPreferences),
    CCDScheduledTasks: createScheduledTasksBridge(web.CCDScheduledTasks),
    CoworkScheduledTasks: createScheduledTasksBridge(web.CoworkScheduledTasks),
    CoworkSpaces: createCoworkSpacesBridge(web.CoworkSpaces),
    Resources: createResourcesBridge(web.Resources),
    FramebufferPreview: createFramebufferPreviewBridge(web.FramebufferPreview),
    CoworkFilePreview: createCoworkFilePreviewBridge(web.CoworkFilePreview),
    CoworkArtifacts: createCoworkArtifactsBridge(web.CoworkArtifacts),
    FileSystem: {
      browseFiles: async (options) => normalizeStringArray(await web.FileSystem?.browseFiles?.(options).catch(() => [])),
      browseFolder: async (options, defaultPath) => {
        const result = await web.FileSystem?.browseFolder?.(options, defaultPath).catch(() => null);
        if (typeof result === "string" && result.length > 0) return result;
        if (Array.isArray(result) && typeof result[0] === "string") return result[0];
        return null;
      },
      getSystemPath: async (name) => {
        const result = await web.FileSystem?.getSystemPath?.(name).catch(() => null);
        return typeof result === "string" && result.length > 0 ? result : null;
      },
      listFilesInFolder: async (sessionId, folderPath) => listFilesInFolder(web.FileSystem, sessionId, folderPath),
      // Official Gzt/a2e: openLocalFile(sessionId, encodeURIComponent(path), reveal?)
      openLocalFile: async (filePathOrSessionId, encodedFilePath, reveal) => {
        if (typeof encodedFilePath === "string" && encodedFilePath.length > 0) {
          return web.FileSystem?.openLocalFile?.(filePathOrSessionId, encodedFilePath, reveal);
        }
        return web.FileSystem?.openLocalFile?.(filePathOrSessionId);
      },
      // Official Gzt local_session: readLocalFile(sessionId, encodeURIComponent(path)) → {content, encoding?}
      readLocalFile: async (filePathOrSessionId, encodedFilePath, options) => {
        if (typeof encodedFilePath === "string" && encodedFilePath.length > 0) {
          return normalizeLocalFileReadResult(
            await web.FileSystem?.readLocalFile?.(filePathOrSessionId, encodedFilePath, options).catch(() => null),
          );
        }
        return normalizeLocalFileReadResult(
          await web.FileSystem?.readLocalFile?.(filePathOrSessionId, options).catch(() => null),
        );
      },
      showInFolder: async (filePathOrSessionId, encodedFilePath) => {
        if (typeof encodedFilePath === "string" && encodedFilePath.length > 0) {
          return Boolean(await web.FileSystem?.showInFolder?.(filePathOrSessionId, encodedFilePath).catch(() => false));
        }
        return Boolean(await web.FileSystem?.showInFolder?.(filePathOrSessionId).catch(() => false));
      },
      writeLocalFile: async (filePathOrSessionId, encodedFilePathOrData, dataOrOptions, options) => {
        const writeArgs = normalizeWriteLocalFileArgs(filePathOrSessionId, encodedFilePathOrData, dataOrOptions, options);
        if (writeArgs.officialSignature) {
          return web.FileSystem?.writeLocalFile?.(
            writeArgs.sessionId,
            writeArgs.encodedFilePath,
            writeArgs.data,
            writeArgs.options,
          );
        }
        return web.FileSystem?.writeLocalFile?.(writeArgs.filePath, writeArgs.data, writeArgs.options);
      },
    },
    OfficeAddinFiles: createOfficeAddinFilesBridge(officeAddin?.OfficeAddinFiles, web.OpenDocuments),
    Preferences: {
      getWorkspaceContext: () => getWorkspaceContext(web),
      getPreferences: async () => normalizePreferences(await settings?.AppPreferences?.getPreferences?.()),
      setPreference: async (key, value) => {
        await settings?.AppPreferences?.setPreference?.(key, value);
      },
      onPreferencesChanged: (listener) => {
        const subscribe = settings?.AppPreferences?.preferencesChanged ?? settings?.AppPreferences?.onPreferencesChanged;
        return subscribe?.((preferences) => listener(normalizePreferences(preferences))) ?? (() => {});
      },
      getDirectoryPath: async (multiple = false) => {
        const paths = await settings?.FilePickers?.getDirectoryPath?.(multiple);
        return paths?.length ? paths : null;
      },
      isStartupOnLoginEnabled: async () => Boolean(await settings?.Startup?.isStartupOnLoginEnabled?.().catch(() => false)),
      setStartupOnLoginEnabled: async (enabled) => Boolean(await settings?.Startup?.setStartupOnLoginEnabled?.(enabled).catch(() => false)),
      isMenuBarEnabled: async () => {
        const value = await settings?.Startup?.isMenuBarEnabled?.().catch(() => true);
        return value === undefined ? true : Boolean(value);
      },
      setMenuBarEnabled: async (enabled) => Boolean(await settings?.Startup?.setMenuBarEnabled?.(enabled).catch(() => false)),
      getGlobalShortcut: async () => {
        const value = await settings?.GlobalShortcut?.getGlobalShortcut?.().catch(() => null);
        return typeof value === "string" && value.length > 0 ? value : null;
      },
      setGlobalShortcut: async (accelerator) => Boolean(await settings?.GlobalShortcut?.setGlobalShortcut?.(accelerator).catch(() => false)),
      onGlobalShortcutChanged: (listener) => {
        const subscribe =
          settings?.GlobalShortcut?.onGlobalShortcutChange
          ?? settings?.GlobalShortcut?.globalShortcutChange;
        return subscribe?.((accelerator) => {
          listener(typeof accelerator === "string" ? accelerator : null);
        }) ?? (() => {});
      },
      getSupportedFeatures: async () => {
        const raw = await settings?.AppFeatures?.getSupportedFeatures?.().catch(() => null);
        return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      },
    },
    Window: {
      close: async () => {
        await web.WindowControl?.close?.();
      },
      openPopout: async (entry) => {
        const ok = await web.WindowControl?.openPopout?.(entry);
        return ok === true;
      },
      dockPopout: async () => {
        const ok = await web.WindowControl?.dockPopout?.();
        return ok === true;
      },
      setAlwaysOnTop: async (on) => {
        return asStrictBoolean(await web.WindowControl?.setAlwaysOnTop?.(on));
      },
      getAlwaysOnTop: async () => asStrictBoolean(await web.WindowControl?.getAlwaysOnTop?.()),
      show: async () => {
        await web.WindowControl?.show?.();
      },
      setModalScrimActive: async (active) => {
        await web.WindowControl?.setModalScrimActive?.(active);
      },
      reportModalScrim: async (id, active) => {
        await web.WindowControl?.reportModalScrim?.(id, active);
      },
      reportFrameLayout: async (layout) => {
        await web.WindowControl?.reportFrameLayout?.(layout);
      },
      reportSidebarPlaceholder: async (state) => {
        await web.WindowControl?.reportSidebarPlaceholder?.(state);
      },
      // Strict true-check: Boolean(object) would wrongly kill traffic-light spacer (qWt).
      getFullscreen: async () => asStrictBoolean(await web.WindowState?.getFullscreen?.()),
      getZoomFactor: async () => {
        const zoom = Number(await web.WindowState?.getZoomFactor?.());
        return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
      },
      onFullscreenChanged: (listener) => {
        const subscribe = web.WindowState?.onFullscreenChanged ?? web.WindowState?.fullscreenChanged;
        if (!subscribe) return () => undefined;
        return subscribe((value) => {
          listener(asStrictBoolean(value));
        });
      },
      onZoomFactorChanged: (listener) => {
        const subscribe = web.WindowState?.onZoomFactorChanged ?? web.WindowState?.zoomFactorChanged;
        if (!subscribe) return () => undefined;
        return subscribe((value) => {
          const zoom = Number(value);
          listener(Number.isFinite(zoom) && zoom > 0 ? zoom : 1);
        });
      },
      onEpitaxyPopoutDocked: (listener) => {
        const subscribe = web.WindowState?.onEpitaxyPopoutDocked ?? web.WindowState?.epitaxyPopoutDocked;
        if (!subscribe) return () => undefined;
        return subscribe((value) => {
          listener(asRecord(value));
        });
      },
    },
    WindowManager: createWindowManagerBridge(namespaces.electronWindow?.WindowManager),
    EngineSurface: createEngineSurfaceBridge(namespaces.engineSurface?.EngineSurface),
    Skills: createSkillsBridge(namespaces.skills?.Skills),
    Telemetry: createTelemetryBridge(namespaces.telemetry),
  };
}

export function createOfficialDesktopBridge(
  web: RawClaudeWebBridge,
  settings?: RawClaudeSettingsBridge,
  officeAddin?: RawClaudeOfficeAddinBridge,
  extra?: RawOfficialExtraNamespaces,
): DesktopBridge {
  return createDesktopBridgeFromOfficialNamespaces(web, settings, officeAddin, extra);
}

function asStrictBoolean(value: unknown): boolean {
  return value === true;
}

function createWindowManagerBridge(raw: RawWindowManagerBridge | undefined): WindowManagerBridge {
  return {
    registerWindow: async (idOrConfig, options) => {
      const fn = raw?.RegisterWindow ?? raw?.registerWindow;
      if (options !== undefined) {
        return await fn?.call(raw, idOrConfig, options);
      }
      return await fn?.call(raw, idOrConfig);
    },
    unregisterWindow: async (windowId) => {
      const fn = raw?.UnregisterWindow ?? raw?.unregisterWindow;
      await fn?.call(raw, windowId);
    },
    updateWindow: async (windowId, patch) => {
      const fn = raw?.UpdateWindow ?? raw?.updateWindow;
      return await fn?.call(raw, windowId, patch);
    },
    destroyWindow: async (windowId) => {
      const fn = raw?.DestroyWindow ?? raw?.destroyWindow;
      await fn?.call(raw, windowId);
    },
    windowAction: async (windowId, action, payload) => {
      const fn = raw?.WindowAction ?? raw?.windowAction;
      if (payload !== undefined) {
        return await fn?.call(raw, windowId, action, payload);
      }
      return await fn?.call(raw, windowId, action);
    },
    getWindowState: async (windowId) => {
      const fn = raw?.GetWindowState ?? raw?.getWindowState;
      const result = windowId !== undefined
        ? await fn?.call(raw, windowId).catch(() => null)
        : await fn?.call(raw).catch(() => null);
      if (typeof result === "object" && result !== null && !Array.isArray(result)) {
        return result as Record<string, unknown>;
      }
      return null;
    },
    onWindowEvent: (listener) => {
      const subscribe = raw?.onWindowEvent ?? raw?.WindowEvent ?? raw?.windowEvent;
      if (!subscribe) return () => undefined;
      return subscribe.call(raw, (event) => {
        listener(event);
      });
    },
  };
}

function createEngineSurfaceBridge(raw: RawEngineSurfaceBridge | undefined): EngineSurfaceBridge {
  return {
    isAvailable: () => {
      if (!raw) return false;
      if (typeof raw.isAvailable === "function") {
        return raw.isAvailable() === true;
      }
      return (
        typeof raw.uiRender === "function"
        || typeof raw.uiPress === "function"
        || typeof raw.uiInput === "function"
        || typeof raw.uiSelect === "function"
        || typeof raw.uiPromptEdit === "function"
      );
    },
    uiRender: async (...args) => await raw?.uiRender?.(...args),
    uiPress: async (...args) => await raw?.uiPress?.(...args),
    uiInput: async (...args) => await raw?.uiInput?.(...args),
    uiSelect: async (...args) => await raw?.uiSelect?.(...args),
    uiPromptEdit: async (...args) => await raw?.uiPromptEdit?.(...args),
  };
}

function normalizeBundledSkillRecords(rawList: unknown): BundledSkillRecord[] {
  if (!Array.isArray(rawList)) return [];
  const normalized: BundledSkillRecord[] = [];
  for (const entry of rawList) {
    const item = asRecord(entry);
    const name = stringValue(item.name);
    if (!name) continue;
    const skillId = stringValue(item.skillId) ?? name;
    const description = typeof item.description === "string" ? item.description : "";
    const creatorType = stringValue(item.creatorType);
    const source = stringValue(item.source);
    const updatedAt = stringValue(item.updatedAt);
    normalized.push({
      skillId,
      name,
      description,
      ...(creatorType ? { creatorType } : {}),
      ...(source ? { source } : {}),
      ...(updatedAt ? { updatedAt } : {}),
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
    });
  }
  return normalized;
}

function normalizeSkillFileEntries(rawFiles: unknown): Array<{ path: string; content: string }> {
  if (!Array.isArray(rawFiles)) return [];
  const normalized: Array<{ path: string; content: string }> = [];
  for (const entry of rawFiles) {
    const item = asRecord(entry);
    const filePath = stringValue(item.path);
    if (!filePath) continue;
    normalized.push({
      path: filePath,
      content: typeof item.content === "string" ? item.content : "",
    });
  }
  return normalized;
}

function createSkillsBridge(raw: RawSkillsBridge | undefined): SkillsBridge {
  return {
    listSkills: async () =>
      normalizeBundledSkillRecords(await raw?.listSkills?.().catch(() => [])),
    listBundledSkills: async () =>
      normalizeBundledSkillRecords(await raw?.listBundledSkills?.().catch(() => [])),
    getSkillFiles: async (skillRef) =>
      normalizeSkillFileEntries(await raw?.getSkillFiles?.(skillRef).catch(() => [])),
  };
}

function createTelemetryBridge(raw: RawClaudeTelemetryBridge | undefined): TelemetryBridge {
  return {
    reportRendererMemory: async (...args) => {
      if (raw?.RendererMemoryReporter?.report) {
        await raw.RendererMemoryReporter.report(...args);
        return;
      }
      const fn = raw?.reportRendererMemory ?? raw?.Telemetry?.reportRendererMemory;
      await fn?.(...args);
    },
    reportPrintCall: async (...args) => {
      if (raw?.PrintCallReporter?.report) {
        await raw.PrintCallReporter.report(...args);
        return;
      }
      const fn = raw?.reportPrintCall ?? raw?.Telemetry?.reportPrintCall;
      await fn?.(...args);
    },
  };
}

function createLocalSessionEnvironmentBridge(raw: RawLocalSessionEnvironmentBridge | undefined): DesktopBridge["LocalSessionEnvironment"] {
  return {
    get: async () => normalizeEnvironmentMap(await raw?.get?.().catch(() => ({}))),
    save: async (env) => {
      await raw?.save?.(normalizeEnvironmentMap(env));
      return true;
    },
  };
}

/** Official claude.web.Resources (Le) for XC Files browser. */
function createResourcesBridge(raw: RawClaudeWebBridge["Resources"] | undefined): DesktopBridge["Resources"] {
  if (!raw) return undefined;
  return {
    fetchMentionOptions: async (query, kind) => {
      const result = await raw.fetchMentionOptions?.(query, kind).catch(() => []);
      if (!Array.isArray(result)) return [];
      return result.flatMap((entry) => {
        const item = asRecord(entry);
        const rawId = stringValue(item.id);
        if (!rawId) return [];
        // Official QC requires id "file-${absPath}"; desktop may emit bare abs paths.
        const id = rawId.startsWith("file-")
          ? rawId
          : (rawId.startsWith("/") ? `file-${rawId}` : rawId);
        const metaRecord = asRecord(item.metadata);
        let metadata: string | undefined;
        if (typeof item.metadata === "string") {
          metadata = item.metadata;
        } else if (item.metadata != null) {
          // Prefer relative path when desktop only provides abs path.
          const metaPath = stringValue(metaRecord.path);
          metadata = JSON.stringify({
            ...metaRecord,
            path: metaPath,
            isDirectory: typeof metaRecord.isDirectory === "boolean" ? metaRecord.isDirectory : undefined,
            positions: Array.isArray(metaRecord.positions) ? metaRecord.positions : undefined,
          });
        }
        return [{
          id,
          label: stringValue(item.label) ?? stringValue(item.name) ?? id,
          metadata,
        }];
      });
    },
    listProjectFiles: async (query) => {
      const result = await raw.listProjectFiles?.(query).catch(() => []);
      return Array.isArray(result) ? result : [];
    },
    searchFileContents: async (query, limit) => {
      const result = await raw.searchFileContents?.(query, limit).catch(() => []);
      if (!Array.isArray(result)) return [];
      return result.flatMap((entry) => {
        const item = asRecord(entry);
        return [{
          absPath: stringValue(item.absPath) ?? stringValue(item.path),
          relativePath: stringValue(item.relativePath) ?? stringValue(item.path),
          line: typeof item.line === "number" ? item.line : undefined,
          preview: stringValue(item.preview) ?? stringValue(item.snippet) ?? stringValue(item.content),
        }];
      });
    },
    setFocusedCwd: async (cwd) => raw.setFocusedCwd?.(cwd),
    getProjectFileList: async (cwd): Promise<ProjectFileListResult> => {
      const result = cwd !== undefined
        ? await raw.getProjectFileList?.(cwd).catch(() => null)
        : await raw.getProjectFileList?.().catch(() => null);
      if (Array.isArray(result)) {
        return { version: 0, paths: normalizeStringArray(result) };
      }
      const record = asRecord(result);
      return {
        version: normalizeProjectFileListVersion(record.version) ?? 0,
        paths: normalizeProjectFilePaths(record.paths),
      };
    },
    getProjectFileListIfChanged: async (knownVersion, cwd): Promise<ProjectFileListIfChangedResult> => {
      const result = cwd !== undefined
        ? await raw.getProjectFileListIfChanged?.(knownVersion, cwd).catch(() => null)
        : await raw.getProjectFileListIfChanged?.(knownVersion).catch(() => null);
      if (typeof result !== "object" || result === null || Array.isArray(result)) {
        return { changed: false, version: knownVersion };
      }
      const record = result as Record<string, unknown>;
      const changed = record.changed === true;
      const version = normalizeProjectFileListVersion(record.version) ?? knownVersion;
      if (Array.isArray(record.paths) || typeof record.paths === "string") {
        return { changed, version, paths: normalizeProjectFilePaths(record.paths) };
      }
      return { changed, version };
    },
    searchFileContentsWithOptions: async (query, options) => {
      const result = options !== undefined
        ? await raw.searchFileContentsWithOptions?.(query, options).catch(() => [])
        : await raw.searchFileContentsWithOptions?.(query).catch(() => []);
      if (Array.isArray(result)) return result;
      const matches = asRecord(result).matches;
      return Array.isArray(matches) ? matches : [];
    },
    setFocusedSshTarget: async (target) => {
      await raw.setFocusedSshTarget?.(target);
    },
    hideFindInPageOverlay: async () => {
      await raw.hideFindInPageOverlay?.();
    },
  };
}

/** Official claude.web.FramebufferPreview (lr) for YR Screen / AN pane. */
function createFramebufferPreviewBridge(
  raw: RawClaudeWebBridge["FramebufferPreview"] | undefined,
): DesktopBridge["FramebufferPreview"] {
  if (!raw) return undefined;
  return {
    attach: async (cwd, sessionName) => {
      // Official ixt: throw "FramebufferPreview not available in this window".
      // Do not swallow — AN pane catch → "Couldn't connect to the screen share."
      const result = await raw.attach?.(cwd, sessionName);
      const item = asRecord(result);
      const sessionId = stringValue(item.sessionId);
      if (!sessionId) return null;
      return {
        sessionId,
        name: stringValue(item.name),
        width: numberOrUndefined(item.width) ?? 0,
        height: numberOrUndefined(item.height) ?? 0,
      };
    },
    detach: async (sessionId) => raw.detach?.(sessionId),
    listSources: async (cwd) => {
      const result = await raw.listSources?.(cwd).catch(() => []);
      if (!Array.isArray(result)) return [];
      return result.flatMap((entry) => {
        const item = asRecord(entry);
        const name = stringValue(item.name);
        if (!name) return [];
        return [{
          id: stringValue(item.id),
          name,
          origin: stringValue(item.origin) ?? stringValue(item.displayId),
        }];
      });
    },
    onSessionFatal: (listener) => {
      const sub = raw.onSessionFatal ?? raw.sessionFatal;
      if (!sub) return () => {};
      return sub((sessionId, message) => {
        listener(String(sessionId ?? ""), String(message ?? ""));
      });
    },
    onSessionResized: (listener) => {
      const sub = raw.onSessionResized ?? raw.sessionResized;
      if (!sub) return () => {};
      return sub((sessionId, width, height) => {
        listener(String(sessionId ?? ""), Number(width) || 0, Number(height) || 0);
      });
    },
    requestFramePort: async (sessionId) => raw.requestFramePort?.(sessionId),
    sendKey: async (...args) => raw.sendKey?.(...args),
    sendPointer: async (...args) => raw.sendPointer?.(...args),
    sendScroll: async (...args) => raw.sendScroll?.(...args),
    setStreamHints: async (sessionId, hints) => raw.setStreamHints?.(sessionId, hints),
  };
}

const chromeMcpServerName = "Claude in Chrome";

function createBrowserUseBridge(
  raw: RawLocalSessionsBridge | undefined,
  preferences: RawClaudeSettingsBridge["AppPreferences"] | undefined,
): DesktopBridge["BrowserUse"] {
  if (!raw?.mcpCallTool) return {};
  const callChromeTool = async (toolName: string, input: Record<string, unknown> = {}) => raw.mcpCallTool?.(chromeMcpServerName, toolName, input);
  return {
    // Official ion-dist basis: c21f11e6d-CxD82rYo.js MRt uses local tool list_connected_browsers/select_browser;
    // PZt.displayName="BrowserPickerButton" renders the same connected-browser picker surface.
    listConnectedBrowsers: async () => normalizeConnectedBrowsers(await callChromeTool("list_connected_browsers").catch(() => [])),
    selectBrowser: async (deviceId) => !mcpToolReturnedError(await callChromeTool("select_browser", { deviceId }).catch(() => ({ isError: true }))),
    switchBrowser: async () => !mcpToolReturnedError(await callChromeTool("switch_browser").catch(() => ({ isError: true }))),
    getSelectedBrowserId: async () => {
      const prefs = await preferences?.getPreferences?.().catch(() => ({}));
      const root = asRecord(prefs);
      const chromeExtension = asRecord(root.chromeExtension);
      return stringValue(chromeExtension.pairedDeviceId) ?? stringValue(root.chromeExtensionPairedDeviceId) ?? null;
    },
  };
}

function mcpToolReturnedError(value: unknown) {
  const raw = asRecord(value);
  const nested = asRecord(raw.result);
  return raw.isError === true || raw.error !== undefined || nested.isError === true || nested.error !== undefined || raw.ok === false;
}

function normalizeConnectedBrowsers(value: unknown): ConnectedBrowser[] {
  const raw = asRecord(value);
  const result = asRecord(raw.result);
  const source = Array.isArray(value)
    ? value
    : Array.isArray(raw.browsers)
      ? raw.browsers
      : Array.isArray(result.browsers)
        ? result.browsers
        : connectedBrowsersFromMcpContent(Array.isArray(raw.content) ? raw.content : result.content);
  const seen = new Set<string>();
  return source
    .map(normalizeConnectedBrowser)
    .filter((browser): browser is ConnectedBrowser => Boolean(browser))
    .filter((browser) => {
      if (seen.has(browser.deviceId)) return false;
      seen.add(browser.deviceId);
      return true;
    });
}

function connectedBrowsersFromMcpContent(content: unknown): unknown[] {
  if (!Array.isArray(content)) return [];
  const text = content.map((item) => stringValue(asRecord(item).text)).find(Boolean);
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : Array.isArray(asRecord(parsed).browsers) ? asRecord(parsed).browsers as unknown[] : [];
  } catch {
    return [];
  }
}

function normalizeConnectedBrowser(value: unknown): ConnectedBrowser | null {
  const raw = asRecord(value);
  const deviceId = stringValue(raw.deviceId) ?? stringValue(raw.device_id) ?? stringValue(raw.id);
  if (!deviceId) return null;
  return {
    deviceId,
    name: stringValue(raw.name) ?? stringValue(raw.displayName) ?? stringValue(raw.display_name),
    osPlatform: stringValue(raw.osPlatform) ?? stringValue(raw.os_platform) ?? stringValue(raw.platform),
  };
}

async function listFilesInFolder(raw: RawFileSystemBridge | undefined, sessionId: string, folderPath: string): Promise<LocalFileEntry[]> {
  if (!raw?.listFilesInFolder) return [];
  const officialResult = await raw.listFilesInFolder(sessionId, folderPath).catch(() => undefined);
  if (officialResult !== undefined) return normalizeLocalFileEntries(officialResult, folderPath);
  const fallbackResult = await raw.listFilesInFolder(folderPath, { entries: true }).catch(() => []);
  return normalizeLocalFileEntries(fallbackResult, folderPath);
}

function decodeOfficialPathArg(filePathOrSessionId: string, encodedFilePath?: string) {
  if (!encodedFilePath) return filePathOrSessionId;
  try {
    return decodeURIComponent(encodedFilePath);
  } catch {
    return encodedFilePath;
  }
}

function normalizeLocalFileReadResult(value: unknown): LocalFileReadResult {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return { content: value };
  const raw = asRecord(value);
  // Keep hash/contents/absPath for c119 vN F (Edit) — do not strip to bare Gzt content shape.
  const content = stringValue(raw.content) ?? stringValue(raw.contents);
  return {
    absPath: stringValue(raw.absPath) ?? stringValue(raw.path),
    content: content ?? undefined,
    contents: stringValue(raw.contents) ?? content ?? undefined,
    encoding: stringValue(raw.encoding) as "base64" | "utf8" | undefined,
    error: stringValue(raw.error),
    hash: stringValue(raw.hash),
    isDirectory: booleanValue(raw.isDirectory),
    mimeType: stringValue(raw.mimeType),
    name: stringValue(raw.name),
    path: stringValue(raw.path) ?? stringValue(raw.absPath),
    size: numberValue(raw.size),
    tooLarge: booleanValue(raw.tooLarge),
  };
}

function normalizeWriteLocalFileArgs(
  filePathOrSessionId: string,
  encodedFilePathOrData: string,
  dataOrOptions?: string | Uint8Array | { encoding?: string },
  options?: { encoding?: string },
) {
  if (typeof dataOrOptions === "string" || dataOrOptions instanceof Uint8Array) {
    return {
      data: dataOrOptions,
      encodedFilePath: encodedFilePathOrData,
      filePath: decodeOfficialPathArg(filePathOrSessionId, encodedFilePathOrData),
      officialSignature: true as const,
      options,
      sessionId: filePathOrSessionId,
    };
  }
  return {
    data: encodedFilePathOrData,
    filePath: filePathOrSessionId,
    officialSignature: false as const,
    options: dataOrOptions,
  };
}

function createOfficeAddinFilesBridge(raw: RawOfficeAddinFilesBridge | undefined, openDocuments: RawOpenDocumentsBridge | undefined): DesktopBridge["OfficeAddinFiles"] {
  const readConnectedFiles = async () => {
    const direct = normalizeConnectedOfficeFiles(await raw?.getConnectedFiles?.().catch(() => undefined));
    if (direct.length > 0) return direct;
    const state = normalizeConnectedOfficeFiles(await raw?.connectedFilesState_$store$_getState?.().catch(() => undefined));
    if (state.length > 0) return state;
    return normalizeConnectedOfficeFiles(await openDocuments?.getOpenDocuments?.().catch(() => []));
  };

  return {
    getConnectedFiles: readConnectedFiles,
    isFeatureEnabled: async () => {
      if (raw?.isFeatureEnabled) return Boolean(await raw.isFeatureEnabled().catch(() => false));
      return Boolean(raw || openDocuments);
    },
    selectFile: async (fileIdOrPath) => {
      const selected = normalizeConnectedOfficeFile(await raw?.selectFile?.(fileIdOrPath).catch(() => null));
      if (selected) return selected;
      const files = await readConnectedFiles();
      return files.find((file) => file.id === fileIdOrPath || file.path === fileIdOrPath) ?? null;
    },
    focusFile: async (fileIdOrPath) => Boolean(await raw?.focusFile?.(fileIdOrPath).catch(() => false)),
    onConnectedFilesChange: (listener) => {
      const subscriptions = [
        raw?.connectedFilesState_$store$_update,
        raw?.onConnectedFilesState_$store$_update,
        raw?.onFileAdded,
        raw?.onFileRemoved,
        raw?.onFileStateChanged,
      ].filter((subscribe): subscribe is RawEventSubscription => Boolean(subscribe));
      if (subscriptions.length === 0) return () => {};
      const removers = subscriptions.map((subscribe) => subscribe(async (event) => {
        const filesFromEvent = normalizeConnectedOfficeFiles(event);
        listener(filesFromEvent.length > 0 ? filesFromEvent : await readConnectedFiles());
      }));
      return () => {
        for (const remove of removers) remove();
      };
    },
  };
}

function normalizeConnectedOfficeFiles(value: unknown): ConnectedOfficeFile[] {
  const raw = asRecord(value);
  const source = Array.isArray(value)
    ? value
    : Array.isArray(raw.files)
      ? raw.files
      : raw.activeFile
        ? [raw.activeFile]
        : [];
  const files = source.map(normalizeConnectedOfficeFile).filter((file): file is ConnectedOfficeFile => Boolean(file));
  const seen = new Set<string>();
  return files.filter((file) => {
    const key = file.path ?? file.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function normalizeConnectedOfficeFile(value: unknown): ConnectedOfficeFile | null {
  const raw = asRecord(value);
  const path = stringValue(raw.path) ?? stringValue(raw.filePath) ?? stringValue(raw.hostPath);
  const document = stringValue(raw.document) ?? stringValue(raw.name) ?? basename(path) ?? stringValue(raw.id);
  const id = stringValue(raw.id) ?? path ?? document;
  if (!id || !document) return null;
  return {
    id,
    document,
    path,
    status: stringValue(raw.status) ?? "Connected",
    appIconBase64: stringValue(raw.appIconBase64) ?? stringValue(raw.app_icon_base64),
    active: booleanValue(raw.active),
  };
}

function createLocalSessionsBridge(raw: RawLocalSessionsBridge | undefined, targetKind: SessionSummary["kind"]): LocalSessionsBridge {
  return {
    list: async () => {
      const items = await raw?.getAll?.();
      return normalizeSessionList(items, targetKind);
    },
    getSession: async (id) => {
      const item = await raw?.getSession?.(id, { skipReplay: true });
      if (!item) return null;
      // Official Ae cold: getSession is meta only. Transcript is U.fetchTranscript /
      // LocalSessions.getTranscript. Re-reading jsonl here doubled a 500MB payload
      // and hid the real load failure behind an empty session.messages fallback.
      return enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw);
    },
    getSessionsForScheduledTask: async (taskId) => normalizeSessionList(await raw?.getSessionsForScheduledTask?.(taskId), targetKind),
    getTranscript: async (id) => normalizeMessages(await raw?.getTranscript?.(id).catch(() => [])) ?? [],
    getTranscriptPage: async (id, beforeUuid, limit) => {
      try {
        const result = await raw?.getTranscriptPage?.(id, beforeUuid, limit);
        if (result != null && typeof result === "object") {
          const page = asRecord(result);
          if (Array.isArray(page.messages)) {
            return {
              messages: normalizeMessages(page.messages) ?? [],
              hasMore: page.hasMore === true,
              cursor: stringValue(page.cursor),
            };
          }
        }
      } catch {
        /* IPC missing / not in LOCAL_SESSIONS_METHODS — do not swallow into empty li. */
      }
      const all = normalizeMessages(await raw?.getTranscript?.(id).catch(() => [])) ?? [];
      return { messages: all, hasMore: false };
    },
    addFolderToSession: async (id, folder) => {
      const item = await raw?.addFolderToSession?.(id, folder);
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    getCodeStats: async () => normalizeCodeStats(await raw?.getCodeStats?.().catch(() => null)),
    getContextUsage: async (id) => normalizeOfficialContextUsageResult(await raw?.getContextUsage?.(id).catch(() => null)),
    getDefaultEffort: async () => normalizeEffort(await raw?.getDefaultEffort?.().catch(() => null)),
    getDefaultPermissionMode: async (cwd) => stringValue(await raw?.getDefaultPermissionMode?.(cwd).catch(() => null)) ?? null,
    getDetectedProjects: async () => normalizeDetectedProjectList(await raw?.getDetectedProjects?.().catch(() => []), targetKind),
    getDiffFileContent: async (idOrCwd, mergeBase, filePath, previousFilePath) => normalizeDiffFileContentResult(await raw?.getDiffFileContent?.(idOrCwd, mergeBase, filePath, previousFilePath)),
    getEffort: async (id) => normalizeEffortApplied(await raw?.getEffort?.(id).catch(() => null)),
    getEffortCatalogDefaults: async (model) => {
      if (!raw?.getEffortCatalogDefaults) return null;
      return normalizeEffortApplied(await raw.getEffortCatalogDefaults(model).catch(() => null));
    },
    getGitInfo: async (idOrCwd) => raw?.getGitInfo?.(idOrCwd),
    getGitDiff: async (idOrCwd, base = "HEAD") => normalizeOfficialGitDiffComparison(await raw?.getGitDiff?.(idOrCwd, base)),
    getGitDiffStats: async (idOrCwd, base = "HEAD") => normalizeGitCommandResult(await raw?.getGitDiffStats?.(idOrCwd, base)),
    getMergeBase: async (idOrCwd, base = "HEAD") => normalizeGitCommandResult(await raw?.getMergeBase?.(idOrCwd, base)),
    getLocalBranches: async (idOrCwd) => normalizeLocalBranches(await raw?.getLocalBranches?.(idOrCwd)),
    getPrStateForBranch: async (idOrCwd, branch) => normalizeLocalPrState(await raw?.getPrStateForBranch?.(idOrCwd, branch).catch(() => null)),
    getPrChecks: async (idOrCwd, prNumberOrBranch) => raw?.getPrChecks?.(idOrCwd, prNumberOrBranch).catch(() => null),
    getPrDetails: async (idOrCwd, prNumberOrBranch) => raw?.getPrDetails?.(idOrCwd, prNumberOrBranch).catch(() => null),
    generateLocalPrContent: async (idOrCwd) => normalizeLocalPrContent(await raw?.generateLocalPrContent?.(idOrCwd).catch(() => null)),
    createLocalPr: async (idOrCwd, options) => {
      // Official kOt bag: {cwd,title,body,baseBranch?,draft?,sessionId?} — product host
      // still accepts multi-arg residual; pass title/body/options for both shapes.
      const title = options?.title;
      const body = options?.body;
      const rawResult = await raw?.createLocalPr?.(
        idOrCwd,
        title,
        body,
        options as Record<string, unknown> | undefined,
      );
      const normalized = normalizeGitCommandResult(rawResult);
      // Official TOt also carries number/url — preserve for UI open-PR path.
      const bag = asRecord(rawResult);
      if (bag) {
        const url = stringValue(bag.url);
        const number = typeof bag.number === "number" ? bag.number : undefined;
        if (url) (normalized as GitCommandResult & { url?: string }).url = url;
        if (number != null) (normalized as GitCommandResult & { number?: number }).number = number;
      }
      return normalized;
    },
    // Official ensureBranchPushed residual bag {success, branch?, error?, errorType?}.
    ensureBranchPushed: async (idOrCwd) => {
      const result = await raw?.ensureBranchPushed?.(idOrCwd).catch((error) => ({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }));
      const bag = asRecord(result);
      if (!bag) return { success: false, error: "Could not push branch to remote." };
      return {
        success: bag.success === true || bag.ok === true,
        branch: stringValue(bag.branch) ?? undefined,
        error: stringValue(bag.error) ?? undefined,
        errorType: stringValue(bag.errorType) ?? undefined,
      };
    },
    commitAllChanges: async (idOrCwd, message) => {
      const result = await raw?.commitAllChanges?.(idOrCwd, message).catch((error) => ({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }));
      const bag = asRecord(result);
      if (!bag) return { success: false, error: "Could not commit changes." };
      return {
        success: bag.success === true || bag.ok === true,
        error: stringValue(bag.error) ?? undefined,
      };
    },
    isWorkingTreeDirty: async (idOrCwd) => (await raw?.isWorkingTreeDirty?.(idOrCwd).catch(() => false)) === true,
    // Official checkGhAvailable → boolean (auth status); bag {available} also accepted.
    checkGhAvailable: async (idOrCwd) => {
      const result = await raw?.checkGhAvailable?.(idOrCwd).catch(() => false);
      if (result === true) return true;
      if (result && typeof result === "object" && (result as { available?: unknown }).available === true) {
        return true;
      }
      return false;
    },
    installGh: async () => {
      const result = await raw?.installGh?.().catch(() => ({ success: false }));
      if (result === true) return true;
      if (result && typeof result === "object") {
        const bag = result as { success?: unknown; error?: unknown };
        return { success: bag.success === true, error: typeof bag.error === "string" ? bag.error : undefined };
      }
      return { success: false };
    },
    // Residual summarizeSession → boolean (Df.start); results via onEvent.
    summarizeSession: async (id) => Boolean(await raw?.summarizeSession?.(id).catch(() => false)),
    startSideChat: async (id) => {
      await raw?.startSideChat?.(id);
    },
    sendSideChatMessage: async (id, text) => {
      await raw?.sendSideChatMessage?.(id, text);
    },
    stopSideChat: async (id) => Boolean(await raw?.stopSideChat?.(id).catch(() => false)),
    getPrReviewComments: async (cwd, prNumber, repo) => {
      const result = await raw?.getPrReviewComments?.(cwd, prNumber, repo).catch(() => null);
      const asRecord = (value: unknown): Record<string, unknown> =>
        value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
      const mapComment = (item: unknown) => {
        const c = asRecord(item);
        const user = asRecord(c.user);
        return {
          author: typeof c.author === "string" ? c.author : typeof user.login === "string" ? user.login : undefined,
          authorAssociation: typeof c.authorAssociation === "string" ? c.authorAssociation : undefined,
          body: typeof c.body === "string" ? c.body : undefined,
          dedupId: typeof c.dedupId === "string" ? c.dedupId : undefined,
          id: typeof c.id === "string" || typeof c.id === "number" ? c.id : undefined,
          line: typeof c.line === "number" ? c.line : undefined,
          path: typeof c.path === "string" ? c.path : undefined,
          resolved: c.resolved === true,
          url: typeof c.html_url === "string" ? c.html_url : typeof c.url === "string" ? c.url : undefined,
          userType: typeof c.userType === "string" ? c.userType : undefined,
        };
      };
      if (result && typeof result === "object" && !Array.isArray(result) && "success" in result) {
        const bag = result as { success?: unknown; comments?: unknown; error?: unknown };
        const comments = Array.isArray(bag.comments) ? bag.comments.map(mapComment) : [];
        return {
          success: bag.success === true,
          comments,
          error: typeof bag.error === "string" ? bag.error : undefined,
        };
      }
      if (Array.isArray(result)) {
        return { success: true, comments: result.map(mapComment) };
      }
      return { success: false, comments: [] };
    },
    summarizeTranscript: async (id, transcript) =>
      Boolean(await raw?.summarizeTranscript?.(id, transcript).catch(() => false)),
    stopSessionSummary: async (id) => Boolean(await raw?.stopSessionSummary?.(id).catch(() => false)),
    // Product title refresh (not residual SessionSummary dump).
    refreshSessionTitle: async (id) => {
      const result = await raw?.refreshSessionTitle?.(id).catch(() => null);
      return result ? normalizeSession(result, targetKind) : null;
    },
    checkRemoteTrust: async (sshConfig, folder) => normalizeTrustResult(await raw?.checkRemoteTrust?.(sshConfig, folder)),
    checkTrust: async (folder) => normalizeTrustResult(await raw?.checkTrust?.(folder)),
    // Official ion residual (env pill tC / Hd): getSSHConfigs, listSSHDirectory, test/ensure SSH.
    getSSHConfigs: async () => {
      const configs = await raw?.getSSHConfigs?.().catch(() => []);
      return Array.isArray(configs) ? configs : [];
    },
    setSSHConfigs: async (configs) => Boolean(await raw?.setSSHConfigs?.(configs).catch(() => false)),
    listSSHDirectory: async (sshConfig, remotePath) => {
      const result = await raw?.listSSHDirectory?.(sshConfig, remotePath).catch((error: unknown) => ({
        entries: [],
        error: error instanceof Error ? error.message : String(error),
      }));
      return normalizeSshDirectoryListing(result);
    },
    testSSHConnection: async (hostOrConfig) => raw?.testSSHConnection?.(hostOrConfig),
    ensureSSHConnected: async (hostOrConfig) => raw?.ensureSSHConnected?.(hostOrConfig),
    saveTrust: async (folder) => raw?.saveTrust?.(folder),
    openInEditor: async (target, editor, line, column) => raw?.openInEditor?.(target, editor, line, column),
    getPermissionMode: async (id) => String(await raw?.getPermissionMode?.(id).catch(() => "default") ?? "default"),
    getAgents: async () => normalizeLocalAgentCatalog(await raw?.getAgents?.().catch(() => [])),
    getSupportedCommands: async (request) => normalizeSupportedCommands(await raw?.getSupportedCommands?.(request).catch(() => [])),
    getWorkingTreeStatus: async (idOrCwd) => normalizeGitCommandResult(await raw?.getWorkingTreeStatus?.(idOrCwd)),
    clearSession: async (id) => raw?.clearSession?.(id),
    launchUltrareview: async (idOrCwd, options) => raw?.launchUltrareview?.(idOrCwd, options),
    // Official / local handler may return utf8 string, null, or structured
    // `{ contents|tooLarge|isDirectory|error }` — not GitCommandResult.
    readFileAtCwd: async (idOrCwd, filePath) => normalizeFileReadResult(await raw?.readFileAtCwd?.(idOrCwd, filePath)) as unknown as GitCommandResult,
    readSessionFile: async (id, filePath) => normalizeFileReadResult(await raw?.readSessionFile?.(id, filePath)) as string | null | Record<string, unknown>,
    readSessionImageAsDataUrl: async (id, filePath) => {
      const result = await raw?.readSessionImageAsDataUrl?.(id, filePath);
      return typeof result === "string" ? result : null;
    },
    getSessionImageStreamUrl: async (id, filePath) => {
      const result = await raw?.getSessionImageStreamUrl?.(id, filePath);
      return typeof result === "string" ? result : null;
    },
    getSessionMediaStreamUrl: async (id, filePath) => {
      const result = await raw?.getSessionMediaStreamUrl?.(id, filePath);
      return typeof result === "string" ? result : null;
    },
    readSessionMediaAsDataUrl: async (id, filePath) => {
      const result = await raw?.readSessionMediaAsDataUrl?.(id, filePath);
      return typeof result === "string" ? result : null;
    },
    pickSessionFile: async (id) => {
      const result = await raw?.pickSessionFile?.(id);
      return typeof result === "string" ? result : null;
    },
    pickFileAtCwd: async (idOrCwd) => {
      const result = await raw?.pickFileAtCwd?.(idOrCwd);
      return typeof result === "string" ? result : null;
    },
    listSessionDirectory: async (id, relative = ".") => {
      const rawEntries = await raw?.listSessionDirectory?.(id, relative).catch(() => []);
      if (!Array.isArray(rawEntries)) return [];
      return rawEntries.flatMap((entry) => {
        const item = asRecord(entry);
        const name = stringValue(item.name);
        const path = stringValue(item.path) ?? stringValue(item.absPath);
        if (!name || !path) return [];
        return [{
          name,
          path,
          isDirectory: Boolean(item.isDirectory),
          isFile: item.isFile === undefined ? !item.isDirectory : Boolean(item.isFile),
          size: typeof item.size === "number" ? item.size : undefined,
          modifiedAt: stringValue(item.modifiedAt),
        }];
      });
    },
    writeSessionFile: async (id, filePath, contents, expectedHash) =>
      normalizeWriteSessionFileResult(await raw?.writeSessionFile?.(id, filePath, contents, expectedHash)),
    respondToToolPermission: async (requestId, decision, updatedInput) => raw?.respondToToolPermission?.(requestId, decision, updatedInput),
    setEffort: async (id, effort) => {
      const item = await raw?.setEffort?.(id, effort);
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    setFastMode: async (id, enabled) => Boolean(await raw?.setFastMode?.(id, enabled)),
    setMcpServers: async (id, mcpServers) => {
      const item = await raw?.setMcpServers?.(id, mcpServers);
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    setModel: async (id, model) => {
      const item = await raw?.setModel?.(id, model);
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    setPermissionMode: async (id, mode) => {
      const item = await raw?.setPermissionMode?.(id, mode);
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    updateSession: async (id, patch) => {
      const { isPinned, ...rest } = patch;
      const officialPatch = isPinned === undefined ? rest : { ...rest, isStarred: isPinned };
      const item = await raw?.updateSession?.(id, officialPatch);
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    changeCwd: async (id, cwd, trustAccepted, trustedDirectory) =>
      normalizeChangeCwdResult(await raw?.changeCwd?.(id, cwd, trustAccepted, trustedDirectory)),
    startShellPty: async (sessionId, cols, rows) => normalizeShellPtyStartResult(await raw?.startShellPty?.(sessionId, cols, rows), await raw?.getShellPtyBuffer?.(sessionId).catch(() => "")),
    interrupt: async (id) => raw?.interrupt?.(id),
    stop: async (id) => raw?.stop?.(id),
    stopShellPty: async (sessionId) => {
      await raw?.stopShellPty?.(sessionId);
    },
    stopTask: async (sessionId, taskId) => raw?.stopTask?.(sessionId, taskId),
    writeShellPty: async (sessionId, data) => {
      await raw?.writeShellPty?.(sessionId, data);
    },
    resizeShellPty: async (sessionId, cols, rows) => {
      await raw?.resizeShellPty?.(sessionId, cols, rows);
    },
    getShellPtyBuffer: async (sessionId) => String(await raw?.getShellPtyBuffer?.(sessionId).catch(() => "") ?? ""),
    getTranscriptFeedback: async (id) => {
      const feedback = await raw?.getTranscriptFeedback?.(id).catch(() => []);
      return Array.isArray(feedback) ? feedback : [];
    },
    onShellPtyEvent: (listener) => {
      const subscribe = raw?.onEvent ?? raw?.onOnEvent;
      return subscribe?.((event) => {
        const normalized = normalizeShellPtyEvent(event);
        if (normalized) listener(normalized);
      }) ?? (() => {});
    },
    start: async (input) => {
      // Official zke: client-supplied messageUuid on first turn so CLI jsonl echo shares
      // outer uuid with the host live-tail seed (prevents double user bubbles on home start).
      const messageUuid = input?.messageUuid ?? createMessageUuid();
      const item = await raw?.start?.(toStartPayload({ ...input, messageUuid }, targetKind));
      return enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw);
    },
    sendMessage: async (id, text, input) => {
      const messageUuid = input?.messageUuid ?? createMessageUuid();
      // LocalSessions residual also accepts images as 3rd arg (do not hardcode []).
      const item = await raw?.sendMessage?.(
        id,
        text,
        input?.images ?? [],
        input?.permissionMode,
        messageUuid,
        {
          messageUuid,
          userSelectedFiles: input?.userSelectedFiles?.length ? input.userSelectedFiles : undefined,
          ...(input?.agent ? { agent: input.agent } : {}),
        },
      );
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    // Official Yr → transport.cancelQueued(sessionId, uuid) → boolean (false = too-late).
    cancelQueuedMessage: async (id, uuid) => {
      const result = await raw?.cancelQueuedMessage?.(id, uuid);
      return result === true;
    },
    // Official cef1 reorderQueued / promoteQueued / sendSteeredNow → boolean.
    reorderQueuedMessage: async (id, uuid, overUuid) => {
      const result = await raw?.reorderQueuedMessage?.(id, uuid, overUuid);
      return result === true;
    },
    promoteQueuedMessage: async (id, uuid) => {
      const result = await raw?.promoteQueuedMessage?.(id, uuid);
      return result === true;
    },
    sendSteeredNow: async (id, uuid) => {
      const result = await raw?.sendSteeredNow?.(id, uuid);
      return result === true;
    },
    forkSession: async (id, messageId) => {
      const item = await raw?.forkSession?.(id, messageId);
      return item ? enrichSessionWithGitInfo(normalizeSession(item, targetKind), raw) : null;
    },
    setManualKeepAwake: async (id, enabled) => {
      await raw?.setManualKeepAwake?.(id, enabled === true);
    },
    rewind: async (id, messageId) => raw?.rewind?.(id, messageId),
    create: async (kind) => {
      const item = await raw?.start?.({ kind, title: kind === "code" ? "General coding session" : "New session" });
      return enrichSessionWithGitInfo(normalizeSession(item, kind), raw);
    },
    archive: async (id, options) => {
      // Official sidebar: CT.archive(n,{cleanupWorktree:!0})
      await raw?.archive?.(id, { cleanupWorktree: options?.cleanupWorktree !== false });
    },
    unarchive: async (id) => {
      await raw?.unarchive?.(id);
    },
    delete: async (id) => {
      await raw?.delete?.(id);
    },
    getUncommittedChanges: async (idOrCwd) => {
      // Official IPC: string[] | null. null = no managed worktree → $Yt proceeds.
      const rawResult = await raw?.getUncommittedChanges?.(idOrCwd);
      if (rawResult == null) return null;
      if (Array.isArray(rawResult)) {
        return rawResult.map((line) => String(line)).filter(Boolean);
      }
      // Legacy GitCommandResult-shaped host — normalize to porcelain lines.
      if (typeof rawResult === "object") {
        const stdout = String((rawResult as { stdout?: unknown }).stdout ?? "").replace(/\r\n/g, "\n").trim();
        return stdout ? stdout.split("\n").filter(Boolean) : [];
      }
      return null;
    },
    setFocusedSession: async (id) => {
      await raw?.setFocusedSession?.(id);
    },
    submitFeedback: async (input) => raw?.submitFeedback?.(input),
    submitTranscriptFeedback: async (sessionIdOrInput, input) => raw?.submitTranscriptFeedback?.(sessionIdOrInput, input),
    onEvent: (listener) => {
      const subscribe = raw?.onEvent ?? raw?.onOnEvent;
      return subscribe?.(listener) ?? (() => {});
    },
    onToolPermissionRequest: (listener) => {
      const subscribe = raw?.onToolPermissionRequest ?? raw?.onOnToolPermissionRequest;
      return subscribe?.(listener) ?? (() => {});
    },
  };
}

function createCoworkSessionsBridge(raw: RawLocalSessionsBridge | undefined): CoworkSessionsBridge {
  const rawAccess = createCoworkRawAccess(raw);
  return {
    ...createCoworkQueryBridge(raw),
    ...createCoworkFileBridge(raw),
    ...createCoworkMutationBridge(raw),
    ...createCoworkLifecycleBridge(raw),
    ...createCoworkDirectMcpBridge(raw),
    ...createCoworkLocalSkillsBridge(raw),
    getSession: rawAccess.getRawSession,
    ...rawAccess,
  };
}

/**
 * Residual ion hT Direct MCP surface (mQe / hQe / disconnect):
 * LocalAgentModeSessions.getDirectMcpServerStatuses / authorizeDirectMcpServer /
 * disconnectDirectMcpServer / onOnDirectMcpServerStatusesChanged.
 */
function createCoworkDirectMcpBridge(raw: RawLocalSessionsBridge | undefined): Pick<
  CoworkSessionsBridge,
  | "getDirectMcpServerStatuses"
  | "authorizeDirectMcpServer"
  | "disconnectDirectMcpServer"
  | "onDirectMcpServerStatusesChanged"
> {
  return {
    getDirectMcpServerStatuses: async () => {
      if (!raw?.getDirectMcpServerStatuses) return [];
      return normalizeDirectMcpStatusList(await raw.getDirectMcpServerStatuses().catch(() => []));
    },
    authorizeDirectMcpServer: async (name) => {
      if (!raw?.authorizeDirectMcpServer) {
        return { ok: false, error: "Desktop bridge not available" };
      }
      return normalizeAuthorizeDirectMcpResult(await raw.authorizeDirectMcpServer(name));
    },
    disconnectDirectMcpServer: async (name) => {
      if (!raw?.disconnectDirectMcpServer) return false;
      return (await raw.disconnectDirectMcpServer(name)) === true;
    },
    onDirectMcpServerStatusesChanged: (listener) => {
      // Residual ion Rrs uses onOnDirectMcpServerStatusesChanged (preload on* alias).
      const subscribe =
        raw?.onDirectMcpServerStatusesChanged ?? raw?.onOnDirectMcpServerStatusesChanged;
      if (!subscribe) return () => {};
      return subscribe((event) => {
        listener(normalizeDirectMcpStatusList(event));
      });
    },
  };
}

/**
 * Official nFt skill IPC (c63a78ed4-DmFZsHvd PLe/HLe/BLe/KLe).
 * Host writes userData/local-skills — not ~/.claude/skills (Code CLI source).
 */
function createCoworkLocalSkillsBridge(raw: RawLocalSessionsBridge | undefined): Pick<
  CoworkSessionsBridge,
  | "listLocalSkills"
  | "saveLocalSkill"
  | "setLocalSkillEnabled"
  | "deleteLocalSkill"
  | "getLocalSkillFiles"
  | "revealLocalSkill"
  | "syncSkills"
> {
  return {
    listLocalSkills: async () => {
      if (!raw?.listLocalSkills) return [];
      const listed = await raw.listLocalSkills().catch(() => []);
      if (!Array.isArray(listed)) return [];
      const out: Array<{
        description?: string;
        enabled?: boolean;
        name: string;
        skillId: string;
        updatedAt?: string;
      }> = [];
      for (const entry of listed) {
        const bag = asRecord(entry);
        const skillId =
          stringValue(bag.skillId) ?? stringValue(bag.name) ?? stringValue(bag.key);
        const name = stringValue(bag.name) ?? skillId;
        if (!skillId || !name) continue;
        out.push({
          skillId,
          name,
          ...(stringValue(bag.description) ? { description: stringValue(bag.description) } : {}),
          enabled: bag.enabled !== false,
          ...(stringValue(bag.updatedAt) ? { updatedAt: stringValue(bag.updatedAt) } : {}),
        });
      }
      return out;
    },
    saveLocalSkill: async (name, description, skillMd, overwrite) => {
      if (!raw?.saveLocalSkill) return { ok: false, error: "Desktop bridge not available" };
      return normalizeSkillMutation(await raw.saveLocalSkill(name, description, skillMd, overwrite));
    },
    setLocalSkillEnabled: async (skillId, enabled) => {
      if (!raw?.setLocalSkillEnabled) return { ok: false, error: "Desktop bridge not available" };
      return normalizeSkillMutation(await raw.setLocalSkillEnabled(skillId, enabled));
    },
    deleteLocalSkill: async (skillId) => {
      if (!raw?.deleteLocalSkill) return { ok: false, error: "Desktop bridge not available" };
      return normalizeSkillMutation(await raw.deleteLocalSkill(skillId));
    },
    getLocalSkillFiles: async (skillId) => {
      if (!raw?.getLocalSkillFiles) return [];
      const files = await raw.getLocalSkillFiles(skillId).catch(() => []);
      if (!Array.isArray(files)) return [];
      return files
        .map((file) => {
          const bag = asRecord(file);
          const path = stringValue(bag.path) ?? stringValue(bag.relativePath);
          if (!path) return null;
          return {
            path,
            ...(typeof bag.content === "string" ? { content: bag.content } : {}),
          };
        })
        .filter((file): file is { content?: string; path: string } => file !== null);
    },
    revealLocalSkill: async (skillId) => {
      await raw?.revealLocalSkill?.(skillId);
    },
    syncSkills: async () => {
      await raw?.syncSkills?.();
    },
  };
}

function normalizeSkillMutation(value: unknown): { ok: boolean; error?: string } {
  const bag = asRecord(value);
  if (bag.ok === true) return { ok: true };
  const error = stringValue(bag.error);
  return error ? { ok: false, error } : { ok: false, error: "Failed to save skill" };
}

function normalizeDirectMcpStatusList(value: unknown): DirectMcpServerStatus[] {
  if (!Array.isArray(value)) return [];
  const out: DirectMcpServerStatus[] = [];
  for (const entry of value) {
    const bag = asRecord(entry);
    const name = stringValue(bag.name);
    const url = stringValue(bag.url);
    if (!name || !url) continue;
    const toolsRaw = Array.isArray(bag.tools) ? bag.tools : [];
    const tools = toolsRaw
      .map((tool) => {
        const t = asRecord(tool);
        const toolName = stringValue(t.name);
        if (!toolName) return null;
        return {
          name: toolName,
          ...(stringValue(t.description) ? { description: stringValue(t.description) } : {}),
          ...(t.inputSchema !== undefined ? { inputSchema: t.inputSchema } : {}),
          ...(stringValue(t.title) ? { title: stringValue(t.title) } : {}),
          ...(t.annotations && typeof t.annotations === "object"
            ? { annotations: t.annotations as { title?: string } }
            : {}),
          ...(t._meta !== undefined ? { _meta: t._meta } : {}),
        };
      })
      .filter((tool): tool is NonNullable<typeof tool> => tool !== null);
    const toolPolicyBag = asRecord(bag.toolPolicy);
    const toolPolicyEntries = Object.entries(toolPolicyBag).filter(
      (pair): pair is [string, string] => typeof pair[1] === "string",
    );
    out.push({
      name,
      url,
      isConnected: bag.isConnected === true,
      hasAuth: bag.hasAuth === true,
      tools,
      ...(toolPolicyEntries.length > 0
        ? { toolPolicy: Object.fromEntries(toolPolicyEntries) }
        : {}),
      ...(stringValue(bag.error) ? { error: stringValue(bag.error) } : {}),
    });
  }
  return out;
}

function normalizeAuthorizeDirectMcpResult(value: unknown): AuthorizeDirectMcpResult {
  const bag = asRecord(value);
  if (bag.ok === true) {
    const tools = normalizeDirectMcpStatusList([
      {
        name: "_",
        url: "https://local.invalid",
        isConnected: true,
        hasAuth: true,
        tools: bag.tools,
      },
    ])[0]?.tools;
    return { ok: true, ...(tools ? { tools } : {}) };
  }
  return {
    ok: false,
    ...(stringValue(bag.error) ? { error: stringValue(bag.error) } : {}),
    ...(bag.cancelled === true ? { cancelled: true } : {}),
  };
}

function createCoworkRawAccess(raw: RawLocalSessionsBridge | undefined) {
  return {
    getRawSession: async (id: string) => {
      const item = await raw?.getSession?.(id, { skipReplay: true });
      return item ? normalizeCoworkSessionSnapshot(item) : null;
    },
    getTranscript: async (id: string) => normalizeCoworkMessageEnvelopes(
      await raw?.getTranscript?.(id).catch(() => []),
    ),
    getRawTranscript: async (id: string) => rawArray(await raw?.getTranscript?.(id).catch(() => [])),
  };
}

function createCoworkQueryBridge(raw: RawLocalSessionsBridge | undefined): CoworkQueryBridge {
  return {
    list: async () => normalizeSessionList(await raw?.getAll?.(), "epitaxy"),
    getSessionsForScheduledTask: async (taskId) => normalizeSessionList(await raw?.getSessionsForScheduledTask?.(taskId), "epitaxy"),
    getCodeStats: async () => normalizeCodeStats(await raw?.getCodeStats?.().catch(() => null)),
    getContextUsage: async (id) => normalizeOfficialContextUsageResult(await raw?.getContextUsage?.(id).catch(() => null)),
    getDefaultEffort: async () => normalizeEffort(await raw?.getDefaultEffort?.().catch(() => null)),
    getDefaultPermissionMode: async (cwd) => stringValue(await raw?.getDefaultPermissionMode?.(cwd).catch(() => null)) ?? null,
    getDetectedProjects: async () => normalizeDetectedProjectList(await raw?.getDetectedProjects?.().catch(() => []), "epitaxy"),
    getDiffFileContent: async (idOrCwd, mergeBase, filePath, previousFilePath) => normalizeDiffFileContentResult(await raw?.getDiffFileContent?.(idOrCwd, mergeBase, filePath, previousFilePath)),
    getEffort: async (id) => normalizeEffortApplied(await raw?.getEffort?.(id).catch(() => null)),
    getEffortCatalogDefaults: async (model) => {
      if (!raw?.getEffortCatalogDefaults) return null;
      return normalizeEffortApplied(await raw.getEffortCatalogDefaults(model).catch(() => null));
    },
    getGitInfo: async (idOrCwd) => raw?.getGitInfo?.(idOrCwd),
    getGitDiff: async (idOrCwd, base = "HEAD") => normalizeOfficialGitDiffComparison(await raw?.getGitDiff?.(idOrCwd, base)),
    getGitDiffStats: async (idOrCwd, base = "HEAD") => normalizeGitCommandResult(await raw?.getGitDiffStats?.(idOrCwd, base)),
    getMergeBase: async (idOrCwd, base = "HEAD") => normalizeGitCommandResult(await raw?.getMergeBase?.(idOrCwd, base)),
    getLocalBranches: async (idOrCwd) => normalizeLocalBranches(await raw?.getLocalBranches?.(idOrCwd)),
    checkRemoteTrust: async (sshConfig, folder) => normalizeTrustResult(await raw?.checkRemoteTrust?.(sshConfig, folder)),
    checkTrust: async (folder) => normalizeTrustResult(await raw?.checkTrust?.(folder)),
    isFolderTrusted: async (folder) => (await raw?.isFolderTrusted?.(folder)) === true,
    saveTrust: async (folder) => raw?.saveTrust?.(folder),
    addTrustedFolder: async (folder) => raw?.addTrustedFolder?.(folder),
    openInEditor: async (target, editor, line, column) => raw?.openInEditor?.(target, editor, line, column),
    getPermissionMode: async (id) => String(await raw?.getPermissionMode?.(id).catch(() => "default") ?? "default"),
    getAgents: async () => normalizeLocalAgentCatalog(await raw?.getAgents?.().catch(() => [])),
    getSupportedCommands: async (request) => normalizeSupportedCommands(await raw?.getSupportedCommands?.(request).catch(() => [])),
    getWorkingTreeStatus: async (idOrCwd) => normalizeGitCommandResult(await raw?.getWorkingTreeStatus?.(idOrCwd)),
  };
}

function createCoworkFileBridge(raw: RawLocalSessionsBridge | undefined): CoworkFileBridge {
  return {
    clearSession: async (id) => raw?.clearSession?.(id),
    launchUltrareview: async (idOrCwd, options) => raw?.launchUltrareview?.(idOrCwd, options),
    // LocalAgentModeSessions does not expose readFileAtCwd; return null so callers
    // can fall through instead of treating a missing method as {ok:false}.
    readFileAtCwd: async (idOrCwd, filePath) => {
      if (!raw?.readFileAtCwd) return null as unknown as GitCommandResult;
      return normalizeFileReadResult(await raw.readFileAtCwd(idOrCwd, filePath)) as unknown as GitCommandResult;
    },
    readSessionFile: async (id, filePath) => {
      if (!raw?.readSessionFile) return null;
      return normalizeFileReadResult(await raw.readSessionFile(id, filePath)) as string | null | Record<string, unknown>;
    },
    readSessionImageAsDataUrl: async (id, filePath) => {
      if (!raw?.readSessionImageAsDataUrl) return null;
      const result = await raw.readSessionImageAsDataUrl(id, filePath);
      return typeof result === "string" ? result : null;
    },
    getSessionImageStreamUrl: async (id, filePath) => {
      if (!raw?.getSessionImageStreamUrl) return null;
      const result = await raw.getSessionImageStreamUrl(id, filePath);
      return typeof result === "string" ? result : null;
    },
    getSessionMediaStreamUrl: async (id, filePath) => {
      if (!raw?.getSessionMediaStreamUrl) return null;
      const result = await raw.getSessionMediaStreamUrl(id, filePath);
      return typeof result === "string" ? result : null;
    },
    readSessionMediaAsDataUrl: async (id, filePath) => {
      if (!raw?.readSessionMediaAsDataUrl) return null;
      const result = await raw.readSessionMediaAsDataUrl(id, filePath);
      return typeof result === "string" ? result : null;
    },
    pickSessionFile: async (id) => {
      const result = await raw?.pickSessionFile?.(id);
      return typeof result === "string" ? result : null;
    },
    pickFileAtCwd: async (idOrCwd) => {
      const result = await raw?.pickFileAtCwd?.(idOrCwd);
      return typeof result === "string" ? result : null;
    },
    writeSessionFile: async (id, filePath, contents, expectedHash) => {
      if (!raw?.writeSessionFile) return null;
      return normalizeWriteSessionFileResult(await raw.writeSessionFile(id, filePath, contents, expectedHash));
    },
  };
}

function createCoworkMutationBridge(raw: RawLocalSessionsBridge | undefined): CoworkMutationBridge {
  return {
    addFolderToSession: async (id, folder) => normalizeCoworkAddFolderResult(await raw?.addFolderToSession?.(id, folder)),
    respondToToolPermission: async (requestId, decision, updatedInput) => raw?.respondToToolPermission?.(requestId, decision, updatedInput),
    respondDirectoryServers: async (requestId, servers) =>
      raw?.respondDirectoryServers?.(requestId, servers),
    respondSlashMenuSkills: async (requestId, skillsJson) =>
      raw?.respondSlashMenuSkills?.(requestId, skillsJson),
    respondPluginSearch: async (requestId, resultsJson) =>
      raw?.respondPluginSearch?.(requestId, resultsJson),
    setEffort: async (id, effort) => normalizeCoworkResult(await raw?.setEffort?.(id, effort)),
    setFastMode: async (id, enabled) => Boolean(await raw?.setFastMode?.(id, enabled)),
    setMcpServers: async (id, mcpServers) => normalizeCoworkResult(await raw?.setMcpServers?.(id, mcpServers)),
    setModel: async (id, model) => normalizeCoworkResult(await raw?.setModel?.(id, model)),
    setPermissionMode: async (id, mode) => normalizeCoworkResult(await raw?.setPermissionMode?.(id, mode)),
    updateSession: async (id, patch) => {
      const { isPinned, ...rest } = patch;
      const officialPatch = isPinned === undefined ? rest : { ...rest, isStarred: isPinned };
      return normalizeCoworkResult(await raw?.updateSession?.(id, officialPatch));
    },
    startShellPty: async (sessionId, cols, rows) => normalizeShellPtyStartResult(await raw?.startShellPty?.(sessionId, cols, rows), await raw?.getShellPtyBuffer?.(sessionId).catch(() => "")),
    stop: async (id) => raw?.stop?.(id),
    stopShellPty: async (sessionId) => { await raw?.stopShellPty?.(sessionId); },
    stopTask: async (sessionId, taskId) => raw?.stopTask?.(sessionId, taskId),
    writeShellPty: async (sessionId, data) => { await raw?.writeShellPty?.(sessionId, data); },
    resizeShellPty: async (sessionId, cols, rows) => { await raw?.resizeShellPty?.(sessionId, cols, rows); },
    getShellPtyBuffer: async (sessionId) => String(await raw?.getShellPtyBuffer?.(sessionId).catch(() => "") ?? ""),
  };
}

function createCoworkLifecycleBridge(raw: RawLocalSessionsBridge | undefined): CoworkLifecycleBridge {
  return {
    getTranscriptFeedback: async (id) => rawArray(await raw?.getTranscriptFeedback?.(id).catch(() => [])),
    onShellPtyEvent: (listener) => {
      const subscribe = raw?.onEvent ?? raw?.onOnEvent;
      return subscribe?.((event) => {
        const normalized = normalizeShellPtyEvent(event);
        if (normalized) listener(normalized);
      }) ?? (() => {});
    },
    start: async (input) => {
      // Official zke: client-supplied messageUuid on first turn so CLI jsonl echo shares
      // outer uuid with the host live-tail seed (prevents double user bubbles).
      const messageUuid = input?.messageUuid ?? createMessageUuid();
      return normalizeSession(
        await raw?.start?.(toStartPayload({ ...input, messageUuid }, "epitaxy")),
        "epitaxy",
        false,
      );
    },
    sendMessage: async (id, text, input) => {
      const messageUuid = input?.messageUuid ?? createMessageUuid();
      await raw?.sendMessage?.(...buildOfficialCoworkSendMessageArgs(id, text, input, messageUuid));
      return null;
    },
    // Residual LocalAgentModeSessions.cancelQueuedMessage → boolean (false = too-late).
    cancelQueuedMessage: async (id, uuid) => {
      const result = await raw?.cancelQueuedMessage?.(id, uuid);
      return result === true;
    },
    forkSession: async (id, messageId) => normalizeCoworkResult(await raw?.forkSession?.(id, messageId)),
    rewind: async (id, messageId) => {
      const prompt = await raw?.rewind?.(id, messageId);
      return typeof prompt === "string" ? prompt : null;
    },
    create: async (kind) => normalizeSession(await raw?.start?.({ kind, title: "New session" }), "epitaxy", false),
    archive: async (id, options) => {
      await raw?.archive?.(id, { cleanupWorktree: options?.cleanupWorktree !== false });
    },
    unarchive: async (id) => { await raw?.unarchive?.(id); },
    delete: async (id) => { await raw?.delete?.(id); },
    getUncommittedChanges: async (idOrCwd) => {
      const rawResult = await raw?.getUncommittedChanges?.(idOrCwd);
      if (rawResult == null) return null;
      if (Array.isArray(rawResult)) return rawResult.map((line) => String(line)).filter(Boolean);
      if (typeof rawResult === "object") {
        const stdout = String((rawResult as { stdout?: unknown }).stdout ?? "").replace(/\r\n/g, "\n").trim();
        return stdout ? stdout.split("\n").filter(Boolean) : [];
      }
      return null;
    },
    setFocusedSession: async (id) => { await raw?.setFocusedSession?.(id); },
    submitFeedback: async (input) => raw?.submitFeedback?.(input),
    submitTranscriptFeedback: async (sessionIdOrInput, input) => raw?.submitTranscriptFeedback?.(sessionIdOrInput, input),
    onEvent: (listener) => {
      const subscribe = raw?.onEvent ?? raw?.onOnEvent;
      return subscribe?.(listener) ?? (() => {});
    },
  };
}

function normalizeCoworkResult(item: unknown) {
  return item ? normalizeSession(item, "epitaxy", false) : null;
}

function normalizeCoworkAddFolderResult(value: unknown) {
  const result = asRecord(value);
  if (result.ok === true && typeof result.folderPath === "string") {
    return { folderPath: result.folderPath, ok: true } as const;
  }
  return {
    error: typeof result.error === "string" ? result.error : "Failed to add folder",
    ok: false,
  } as const;
}

function createCoworkFilePreviewBridge(raw: RawCoworkFilePreviewBridge | undefined): DesktopBridge["CoworkFilePreview"] {
  return {
    isEnabled: async () => (await raw?.isEnabled?.().catch(() => false)) === true,
    isVmReady: async () => (await raw?.isVmReady?.().catch(() => false)) === true,
    show: async (sessionId, encodedPath, bounds) => {
      const result = await raw?.show?.(sessionId, encodedPath, bounds);
      if (typeof result === "boolean") return result;
      const record = asRecord(result);
      return { ok: record.ok === true, painted: record.painted === true, declineReason: record.declineReason };
    },
    hide: async () => {
      const result = await raw?.hide?.();
      return typeof result === "boolean" ? result : undefined;
    },
    parkAndCapture: async (bounds) => {
      const result = await raw?.parkAndCapture?.(bounds).catch(() => null);
      return typeof result === "string" ? result : null;
    },
  };
}

function normalizeCoworkArtifactSummary(value: unknown): import("./types").CoworkArtifactSummary | null {
  const record = asRecord(value);
  if (typeof record.id !== "string" || !record.id) return null;
  const name =
    typeof record.name === "string" && record.name
      ? record.name
      : typeof record.title === "string" && record.title
        ? record.title
        : record.id;
  const createdAt =
    typeof record.createdAt === "number"
      ? record.createdAt
      : typeof record.createdAt === "string"
        ? Date.parse(record.createdAt) || Date.now()
        : Date.now();
  const updatedAt =
    typeof record.updatedAt === "number"
      ? record.updatedAt
      : typeof record.updatedAt === "string"
        ? Date.parse(record.updatedAt) || undefined
        : undefined;
  const errors = Array.isArray(record.errors)
    ? record.errors.filter((item): item is string => typeof item === "string")
    : undefined;
  return {
    ...record,
    id: record.id,
    name,
    createdAt,
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    isStarred: record.isStarred === true || record.starred === true,
    ...(errors ? { errors } : {}),
  };
}

function createCoworkArtifactsBridge(
  raw: RawCoworkArtifactsBridge | undefined,
): DesktopBridge["CoworkArtifacts"] {
  return {
    getAllArtifacts: async () => {
      const rows = await raw?.getAllArtifacts?.().catch(() => []);
      if (!Array.isArray(rows)) return [];
      return rows
        .map((row) => normalizeCoworkArtifactSummary(row))
        .filter((row): row is import("./types").CoworkArtifactSummary => Boolean(row));
    },
    getArtifactMetadata: async (artifactId) =>
      normalizeCoworkArtifactSummary(await raw?.getArtifactMetadata?.(artifactId).catch(() => null)),
    getArtifactIndexHtmlPath: async (artifactId) => {
      const result = await raw?.getArtifactIndexHtmlPath?.(artifactId).catch(() => null);
      return typeof result === "string" ? result : null;
    },
    getArtifactThumbnail: async (artifactId) => {
      const result = await raw?.getArtifactThumbnail?.(artifactId).catch(() => null);
      return typeof result === "string" ? result : null;
    },
    showArtifact: async (artifactId, bounds, version) => {
      const result = await raw?.showArtifact?.(artifactId, bounds, version).catch(() => 0);
      return typeof result === "number" && Number.isFinite(result) ? result : 0;
    },
    hideArtifact: async () => (await raw?.hideArtifact?.().catch(() => false)) === true,
    reloadArtifactView: async () => {
      const result = await raw?.reloadArtifactView?.().catch(() => 0);
      return typeof result === "number" && Number.isFinite(result) ? result : 0;
    },
    parkAndCaptureArtifact: async (bounds) => {
      const result = await raw?.parkAndCaptureArtifact?.(bounds).catch(() => null);
      return typeof result === "string" ? result : null;
    },
    deleteArtifact: async (artifactId, removeFiles) =>
      (await raw?.deleteArtifact?.(artifactId, removeFiles).catch(() => false)) === true,
    restoreArtifactVersion: async (artifactId, version) =>
      (await raw?.restoreArtifactVersion?.(artifactId, version).catch(() => false)) === true,
    setArtifactStarred: async (artifactId, starred) =>
      normalizeCoworkArtifactSummary(
        await raw?.setArtifactStarred?.(artifactId, starred).catch(() => null),
      ),
    isSharingEnabled: async () => (await raw?.isSharingEnabled?.().catch(() => false)) === true,
    shareArtifact: async (artifactId) => {
      const result = asRecord(await raw?.shareArtifact?.(artifactId).catch(() => null));
      if (result.ok === true && typeof result.url === "string") {
        return { ok: true, url: result.url };
      }
      return {
        ok: false,
        error: typeof result.error === "string" ? result.error : "Sharing is not enabled.",
      };
    },
    unshareArtifact: async (artifactId) =>
      (await raw?.unshareArtifact?.(artifactId).catch(() => false)) === true,
    importArtifact: async (sharedUuid) => {
      const result = await raw?.importArtifact?.(sharedUuid).catch(() => ({
        ok: false,
        error: "Sharing is not enabled.",
      }));
      const summary = normalizeCoworkArtifactSummary(result);
      if (summary) return summary;
      const record = asRecord(result);
      return {
        ok: false,
        error: typeof record.error === "string" ? record.error : "Sharing is not enabled.",
      };
    },
    printArtifactToPdf: async () => (await raw?.printArtifactToPdf?.().catch(() => false)) === true,
    onArtifactsChanged: (listener) => {
      const subscribe = raw?.onArtifactsChanged ?? raw?.onOnArtifactsChanged;
      return subscribe?.(listener) ?? (() => {});
    },
  };
}

function createScheduledTasksBridge(raw: RawScheduledTasksBridge | undefined): DesktopBridge["CCDScheduledTasks"] {
  return {
    list: async () => normalizeScheduledTasks(await raw?.getAllScheduledTasks?.()),
    get: async (id) => {
      // Prefer channel-scoped host getScheduledTask when present (code vs cowork separation).
      const direct = await (raw as { getScheduledTask?: (id: string) => Promise<unknown> } | undefined)
        ?.getScheduledTask?.(id)
        .catch(() => null);
      if (direct) return normalizeScheduledTask(direct);
      const tasks = normalizeScheduledTasks(await raw?.getAllScheduledTasks?.());
      return tasks.find((task) => task.id === id) ?? null;
    },
    create: async (input) => {
      const task = await raw?.createScheduledTask?.(input);
      return task ? normalizeScheduledTask(task) : null;
    },
    update: async (id, input) => {
      // Host signature: updateScheduledTask(id, patch). Residual: {scheduledTaskId, ...}.
      const patch = input as Record<string, unknown>;
      const result =
        (await raw?.updateScheduledTask?.(id, patch).catch(() => null)) ??
        (await raw?.updateScheduledTask?.({ scheduledTaskId: id, ...patch }).catch(() => null));
      return result ? normalizeScheduledTask(result) : null;
    },
    updateStatus: async (id, status) => {
      await raw?.updateScheduledTaskStatus?.(id, status);
    },
    // Residual jT.getScheduledTaskFileContent — pYt fire body (string, never invent).
    getFileContent: async (id) => {
      const rawContent = await raw?.getScheduledTaskFileContent?.(id);
      return typeof rawContent === "string" ? rawContent : "";
    },
    updateFileContent: async (id, content) => {
      const result = await raw?.updateScheduledTaskFileContent?.(id, content);
      return result === true;
    },
    // Residual jT: only true when host returns true (already-empty chrome → false).
    removeApprovedPermission: async (id, toolName) => {
      const result = await raw?.removeApprovedPermission?.(id, toolName);
      return result === true;
    },
    clearChromePermissions: async (id) => {
      const result = await raw?.clearChromePermissions?.(id);
      return result === true;
    },
    onEvent: (listener) => {
      const subscribe = raw?.onScheduledTaskEvent ?? raw?.onOnScheduledTaskEvent;
      return subscribe?.(listener) ?? (() => {});
    },
  };
}

function createCoworkSpacesBridge(raw: RawCoworkSpacesBridge | undefined): DesktopBridge["CoworkSpaces"] {
  return {
    list: async () => normalizeCoworkSpaces(await raw?.getAllSpaces?.()),
    get: async (spaceId) => {
      const space = await raw?.getSpace?.(spaceId);
      if (!space) return null;
      return normalizeCoworkSpaces([space])[0] ?? null;
    },
    create: async (input) => {
      const created = await raw?.createSpace?.(input);
      if (!created) return null;
      const spaces = normalizeCoworkSpaces([created]);
      return spaces[0] ?? null;
    },
    update: async (spaceId, input) => {
      const updated = await raw?.updateSpace?.(spaceId, input as Record<string, unknown>);
      if (!updated) return null;
      return normalizeCoworkSpaces([updated])[0] ?? null;
    },
    createSpaceFolder: async (location, name) => {
      const result = await raw?.createSpaceFolder?.(location, name);
      if (typeof result === "string" && result.length > 0) return result;
      const record = asRecord(result);
      return stringValue(record.path) ?? stringValue(record.folderPath) ?? stringValue(record.folder) ?? null;
    },
    addFolderToSpace: async (spaceId, folderPath) => {
      await raw?.addFolderToSpace?.(spaceId, folderPath);
    },
    removeFolderFromSpace: async (spaceId, folderPath) => {
      await raw?.removeFolderFromSpace?.(spaceId, folderPath);
    },
    addLinkToSpace: async (spaceId, link) => {
      await raw?.addLinkToSpace?.(spaceId, link);
    },
    removeLinkFromSpace: async (spaceId, link) => {
      await raw?.removeLinkFromSpace?.(spaceId, typeof link === "string" ? { url: link } : link);
    },
    getAutoMemoryDir: async (spaceId) => {
      const result = await raw?.getAutoMemoryDir?.(spaceId);
      return typeof result === "string" && result.length > 0 ? result : null;
    },
    listFolderContents: async (spaceId, folderPath) => {
      // Official residual Fe.listFolderContents(spaceId, folderPath) only.
      // Do not fall back to single-arg path readdir — that mis-reads spaceId as a path
      // and returns [] / wrong trees (breaks Ya memory + folder expand).
      try {
        const result = await raw?.listFolderContents?.(spaceId, folderPath);
        return normalizeSpaceFolderEntries(result, folderPath);
      } catch {
        return [];
      }
    },
    copyFilesToSpaceFolder: async (spaceId, filePaths) => {
      const result = await raw?.copyFilesToSpaceFolder?.(spaceId, filePaths);
      return normalizeStringArray(result);
    },
    onEvent: (listener) => {
      const subscribe = raw?.onSpaceEvent ?? raw?.onOnSpaceEvent;
      return subscribe?.(listener) ?? (() => {});
    },
  };
}

/**
 * Official list residual: keep archived rows so RecentsControls status=archived works.
 * Default filter (includeByStatus / buildRecentsGroups) skips archived — do not hard-drop here.
 */
function normalizeSessionList(items: unknown, targetKind: SessionSummary["kind"]): SessionSummary[] {
  return (Array.isArray(items) ? items : [])
    .map((item) => normalizeSession(item, targetKind))
    .sort((left, right) => right.updatedAtMs - left.updatedAtMs);
}

function normalizeDetectedProjectList(items: unknown, targetKind: SessionSummary["kind"]): SessionSummary[] {
  return (Array.isArray(items) ? items : [])
    .map((item) => normalizeDetectedProject(item, targetKind))
    .filter((session): session is SessionSummary => Boolean(session?.cwd));
}

function normalizeDetectedProject(item: unknown, targetKind: SessionSummary["kind"]): SessionSummary | null {
  const raw = asRecord(item);
  const cwd = stringValue(raw.cwd) ?? stringValue(raw.root) ?? stringValue(raw.path) ?? stringValue(raw.id);
  if (!cwd) return null;

  const updatedAtMs = timestampValue(raw.updatedAt) ?? timestampValue(raw.lastActivityAt) ?? Date.now();
  const name = stringValue(raw.name) ?? basename(cwd) ?? cwd;
  const branch = stringValue(raw.branch);
  return {
    id: stringValue(raw.id) ?? cwd,
    title: name,
    createdAtMs: updatedAtMs,
    updatedAt: relativeLabel(updatedAtMs),
    updatedAtMs,
    kind: targetKind,
    sessionKind: targetKind === "code" ? "code" : "cowork",
    cwd,
    folders: Array.isArray(raw.folders) ? raw.folders.filter((folder): folder is string => typeof folder === "string") : [cwd],
    repo: {
      name,
      branch,
    },
    isArchived: false,
    isRunning: false,
    isUnread: false,
    hasWorktree: Boolean(raw.hasWorktree || raw.useWorktree),
    messages: [],
  };
}

function normalizeSession(
  item: unknown,
  targetKind: SessionSummary["kind"],
  includeMessages = true,
): SessionSummary {
  const raw = asRecord(item);
  const original = asRecord(raw._originalSession);
  const id = stringValue(raw.id) ?? stringValue(raw.sessionId) ?? stringValue(original.sessionId) ?? `session_${Date.now()}`;
  // Official mapper M: `originCwd || cwd` (worktree origin wins over worktree cwd).
  const cwd = stringValue(raw.originCwd)
    ?? stringValue(raw.cwd)
    ?? firstString(raw.folders)
    ?? firstString(raw.userSelectedFolders)
    ?? stringValue(original.originCwd)
    ?? stringValue(original.cwd)
    ?? firstString(original.folders)
    ?? firstString(original.userSelectedFolders);
  const updatedAtMs = timestampValue(raw.updatedAt)
    ?? timestampValue(raw.lastActivityAt)
    ?? timestampValue(raw.timestamp)
    ?? timestampValue(original.lastActivityAt)
    ?? timestampValue(raw.createdAt)
    ?? Date.now();
  const createdAtMs = timestampValue(raw.createdAt) ?? timestampValue(original.createdAt) ?? updatedAtMs;
  const lastActivityAt = raw.lastActivityAt ?? original.lastActivityAt;
  const kind = targetKind === "code" || raw.kind === "code" ? "code" : "epitaxy";
  // Official residual: host title wins; empty → worktreeName → "General coding session".
  // Do NOT invent firstMessageText as title (prompt "1" was product invent).
  const title = stringValue(raw.title)
    ?? stringValue(raw.worktreeName)
    ?? (kind === "code" ? "General coding session" : "New session");
  const titleSourceRaw = stringValue(raw.titleSource) ?? stringValue(original.titleSource);
  const titleSource = titleSourceRaw === "auto" || titleSourceRaw === "user" || titleSourceRaw === "prompt"
    ? titleSourceRaw
    : undefined;

  return {
    bufferedMessages: includeMessages ? normalizeMessages(raw.bufferedMessages ?? original.bufferedMessages) : undefined,
    chromePermissionMode: stringValue(raw.chromePermissionMode) ?? stringValue(original.chromePermissionMode),
    cuSelectedDisplayId: numberOrUndefined(raw.cuSelectedDisplayId ?? original.cuSelectedDisplayId),
    id,
    title,
    titleSource,
    createdAtMs,
    updatedAt: relativeLabel(updatedAtMs),
    updatedAtMs,
    ...(lastActivityAt !== undefined && lastActivityAt !== null ? { lastActivityAt } : {}),
    kind,
    sessionKind: kind === "code" ? "code" : "cowork",
    cwd,
    sshConfig: normalizeWorkspaceSshConfig(raw.sshConfig ?? original.sshConfig),
    effort: stringValue(raw.effort) ?? stringValue(original.effort),
    fastMode: booleanValue(raw.fastMode) ?? booleanValue(original.fastMode),
    loops: normalizeComposerLoops(raw.loops ?? original.loops),
    folders: Array.isArray(raw.folders) ? raw.folders.filter((folder): folder is string => typeof folder === "string") : undefined,
    folderExists: booleanValue(raw.folderExists) ?? booleanValue(original.folderExists),
    homePath: stringValue(raw.homePath) ?? stringValue(original.homePath),
    hostLoopMode: booleanValue(raw.hostLoopMode) ?? booleanValue(original.hostLoopMode),
    initialMessage: stringValue(raw.initialMessage) ?? stringValue(original.initialMessage),
    initializationStatus: raw.initializationStatus ?? original.initializationStatus,
    tags: normalizeStringArray(raw.tags ?? original.tags),
    mcqAnswers: raw.mcqAnswers ?? original.mcqAnswers,
    userSelectedFolders: normalizeStringArray(raw.userSelectedFolders ?? original.userSelectedFolders),
    fsDetectedFiles: normalizeCoworkDetectedFiles(raw.fsDetectedFiles ?? original.fsDetectedFiles),
    mountedProjects: normalizeCoworkMountedProjects(raw.mountedProjects ?? original.mountedProjects),
    model: stringValue(raw.model) ?? stringValue(original.model),
    permissionMode: stringValue(raw.permissionMode) ?? stringValue(original.permissionMode),
    repo: repoInfo(raw, cwd),
    scheduledTaskId: stringValue(raw.scheduledTaskId) ?? stringValue(original.scheduledTaskId),
    sessionType: mappedOfficialSessionType(raw, original, kind),
    spaceId: stringValue(raw.spaceId) ?? stringValue(original.spaceId),
    connectionState: stringValue(raw.connectionState) ?? stringValue(original.connectionState),
    nextReconnectTime: timestampValue(raw.nextReconnectTime) ?? timestampValue(original.nextReconnectTime),
    origin: stringValue(raw.origin) ?? stringValue(original.origin),
    showRetryButton: booleanValue(raw.showRetryButton) ?? booleanValue(original.showRetryButton),
    statusMessage: stringValue(raw.statusMessage) ?? stringValue(raw.sessionStatusMessage) ?? stringValue(original.statusMessage) ?? stringValue(original.sessionStatusMessage),
    postTurnSummary: normalizePostTurnSummary(raw.postTurnSummary ?? raw.post_turn_summary ?? original.postTurnSummary ?? original.post_turn_summary),
    promptSuggestion: stringValue(raw.promptSuggestion) ?? stringValue(original.promptSuggestion),
    // Official frame pin uses pinnedOrder; host may also set isPinned / starred.
    isPinned: Boolean(raw.isPinned ?? raw.pinned ?? raw.isStarred ?? original.isPinned ?? original.isStarred),
    isArchived: Boolean(raw.archived ?? raw.isArchived ?? original.archived ?? original.isArchived),
    manualKeepAwake: booleanValue(raw.manualKeepAwake) ?? booleanValue(original.manualKeepAwake) ?? false,
    isAgentCompleted: booleanValue(raw.isAgentCompleted) ?? booleanValue(original.isAgentCompleted),
    hasCompleted: booleanValue(raw.hasCompleted) ?? booleanValue(original.hasCompleted) ?? false,
    error: stringValue(raw.error) ?? stringValue(original.error),
    isRunning: isRunning(raw),
    isUnread: Boolean(raw.isUnread ?? original.isUnread),
    hasWorktree: hasWorktree(raw, original),
    // Official session.prs residual — CodeStatusGlyph yje / AutoArchive.
    prs: normalizeSessionPrRefs(raw.prs ?? original.prs),
    messages: includeMessages ? normalizeMessages(raw.messages) : undefined,
    pendingToolPermissions: normalizePendingToolPermissions(raw.pendingToolPermissions, id),
  };
}

function normalizeCoworkSessionSnapshot(item: unknown): CoworkSessionSnapshot {
  const raw = asRecord(item);
  const original = asRecord(raw._originalSession);
  const normalized = normalizeSession(item, "epitaxy", false);
  const { bufferedMessages: _bufferedMessages, messages: _messages, ...metadata } = normalized;
  return {
    ...metadata,
    bufferedMessages: normalizeCoworkMessageEnvelopes(raw.bufferedMessages ?? original.bufferedMessages),
    messages: normalizeCoworkMessageEnvelopes(raw.messages ?? original.messages),
    rawBufferedMessages: rawArray(raw.bufferedMessages ?? original.bufferedMessages),
    rawMessages: rawArray(raw.messages ?? original.messages),
    rawSession: item,
  };
}

function normalizeCoworkMessageEnvelopes(value: unknown): CoworkMessageEnvelope[] {
  if (!Array.isArray(value)) return [];
  return value.map((message, index) => {
    const raw = asRecord(message);
    const nestedMessage = asRecord(raw.message);
    const author = stringValue(raw.author);
    const rawRole = stringValue(raw.role) ?? stringValue(nestedMessage.role);
    const rawType = stringValue(raw.type);
    const role = rawRole === "assistant" || rawRole === "system"
      ? rawRole
      : author === "assistant" || rawType === "assistant" || rawType === "result"
        ? "assistant"
        : author === "system" || rawType === "system" || rawType === "error"
          ? "system"
          : "user";
    return {
      createdAt: stringValue(raw.createdAt) ?? stringValue(raw.timestamp) ?? new Date().toISOString(),
      id: stringValue(raw.id) ?? stringValue(raw.uuid) ?? stringValue(raw.message_id) ?? `cowork_msg_${index}`,
      raw: message,
      role,
      text: messageText(raw),
    };
  });
}

function normalizeCoworkSpaceFolders(value: unknown): CoworkSpaceSummary["folders"] {
  if (!Array.isArray(value)) return undefined;
  const folders = value
    .map((item) => {
      if (typeof item === "string" && item.length > 0) return { path: item };
      const raw = asRecord(item);
      const folderPath = stringValue(raw.path) ?? stringValue(raw.folderPath) ?? stringValue(raw.folder);
      return folderPath ? { path: folderPath } : null;
    })
    .filter((item): item is { path: string } => Boolean(item));
  return folders.length > 0 ? folders : [];
}

/** Residual listFolderContents may return string[] (host readdir) or entry objects. */
function normalizeSpaceFolderEntries(value: unknown, parentPath: string): import("./types").SpaceFolderEntry[] {
  if (!Array.isArray(value)) return [];
  const sep = parentPath.includes("\\") && !parentPath.includes("/") ? "\\" : "/";
  const parent = parentPath.replace(/[\\/]+$/, "");
  return value
    .map((item) => {
      if (typeof item === "string" && item.length > 0) {
        const name = item.split(/[\\/]/).filter(Boolean).pop() ?? item;
        const fullPath = item.includes("/") || item.includes("\\") ? item : `${parent}${sep}${name}`;
        return { name, path: fullPath, isDirectory: !name.includes(".") };
      }
      const raw = asRecord(item);
      const name = stringValue(raw.name) ?? stringValue(raw.displayName);
      const entryPath =
        stringValue(raw.path) ??
        (name ? `${parent}${sep}${name}` : undefined);
      if (!name || !entryPath) return null;
      return {
        name,
        path: entryPath,
        isDirectory: booleanValue(raw.isDirectory) ?? booleanValue(raw.isDir) ?? undefined,
      };
    })
    .filter((item): item is import("./types").SpaceFolderEntry => Boolean(item));
}

function normalizeCoworkSpaceLinks(value: unknown): CoworkSpaceSummary["links"] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string" && item.length > 0) return { url: item };
      const raw = asRecord(item);
      const url = stringValue(raw.url) ?? stringValue(raw.href) ?? stringValue(raw.link);
      if (!url) return null;
      return {
        url,
        title: stringValue(raw.title) ?? stringValue(raw.name) ?? null,
        provider: stringValue(raw.provider) ?? null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

function normalizeCoworkSpaceProjects(value: unknown): CoworkSpaceSummary["projects"] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string" && item.length > 0) return { uuid: item };
      const raw = asRecord(item);
      const uuid = stringValue(raw.uuid) ?? stringValue(raw.id);
      if (!uuid) return null;
      return { uuid, name: stringValue(raw.name) ?? undefined };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

function normalizeCoworkSpaces(items: unknown): CoworkSpaceSummary[] {
  const spaces: CoworkSpaceSummary[] = [];
  for (const item of Array.isArray(items) ? items : []) {
    const raw = asRecord(item);
    const id = stringValue(raw.id) ?? stringValue(raw.uuid);
    if (!id) continue;
    spaces.push({
      id,
      name: stringValue(raw.name) ?? stringValue(raw.title) ?? "",
      description: stringValue(raw.description) ?? stringValue(raw.autoDescription) ?? null,
      instructions: stringValue(raw.instructions) ?? null,
      createdAtMs: timestampValue(raw.createdAt) ?? timestampValue(raw.created_at) ?? undefined,
      updatedAtMs:
        timestampValue(raw.updatedAt) ??
        timestampValue(raw.updated_at) ??
        timestampValue(raw.createdAt) ??
        timestampValue(raw.created_at) ??
        Date.now(),
      isStarred: booleanValue(raw.isStarred) ?? booleanValue(raw.starred),
      sessionIds: normalizeStringArray(raw.sessionIds ?? raw.session_ids),
      folders: normalizeCoworkSpaceFolders(raw.folders),
      links: normalizeCoworkSpaceLinks(raw.links),
      projects: normalizeCoworkSpaceProjects(raw.projects),
    });
  }
  return spaces.sort((left, right) => right.updatedAtMs - left.updatedAtMs);
}

function normalizePostTurnSummary(value: unknown): SessionSummary["postTurnSummary"] {
  const raw = asRecord(value);
  if (Object.keys(raw).length === 0) return undefined;
  return {
    title: stringValue(raw.title),
    description: stringValue(raw.description),
    statusCategory: stringValue(raw.statusCategory) ?? stringValue(raw.status_category),
    statusDetail: stringValue(raw.statusDetail) ?? stringValue(raw.status_detail),
    recentAction: stringValue(raw.recentAction) ?? stringValue(raw.recent_action),
    needsAction: stringValue(raw.needsAction) ?? stringValue(raw.needs_action),
    isNoteworthy: booleanValue(raw.isNoteworthy) ?? booleanValue(raw.is_noteworthy),
  };
}

function normalizeCoworkMountedProjects(value: unknown): CoworkMountedProject[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const projects = value
    .map((item) => {
      const raw = asRecord(item);
      const hostPath = stringValue(raw.hostPath) ?? stringValue(raw.host_path) ?? stringValue(raw.path);
      if (!hostPath) return null;
      return {
        uuid: stringValue(raw.uuid) ?? stringValue(raw.id) ?? hostPath,
        name: stringValue(raw.name) ?? basename(hostPath) ?? hostPath,
        hostPath,
      };
    })
    .filter((project): project is CoworkMountedProject => Boolean(project));
  return projects.length > 0 ? projects : undefined;
}

/** Official Me hydrate: n.fsDetectedFiles array → activity merge (c21f11e6d-CxD82rYo). */
function normalizeCoworkDetectedFiles(value: unknown): CoworkDetectedFile[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const files = value
    .map((item) => {
      const raw = asRecord(item);
      const hostPath = stringValue(raw.hostPath) ?? stringValue(raw.host_path);
      const fileName = stringValue(raw.fileName) ?? stringValue(raw.file_name);
      const timestamp = numberOrUndefined(raw.timestamp);
      if (!hostPath || !fileName || timestamp === undefined) return null;
      return { fileName, hostPath, timestamp };
    })
    .filter((file): file is CoworkDetectedFile => Boolean(file));
  return files.length > 0 ? files : undefined;
}

function normalizeChangeCwdResult(value: unknown): OfficialChangeCwdResult {
  const bag = asRecord(value);
  const status = stringValue(bag.status);
  if (status === "needs_trust") {
    const directory = stringValue(bag.directory) ?? "";
    const sources = Array.isArray(bag.sources)
      ? bag.sources.filter((item): item is string => typeof item === "string")
      : [];
    return { status: "needs_trust", directory, sources };
  }
  if (status === "ok") {
    const files = asRecord(bag.filesCarried);
    const filesCarried = Object.keys(files).length > 0
      ? {
          alreadyThere: typeof files.alreadyThere === "number" ? files.alreadyThere : undefined,
          copied: typeof files.copied === "number" ? files.copied : undefined,
          notCopied: typeof files.notCopied === "number" ? files.notCopied : undefined,
          outcome: stringValue(files.outcome),
        }
      : undefined;
    return {
      status: "ok",
      cwd: stringValue(bag.cwd) ?? "",
      changed: bag.changed === true,
      transcriptRelocated: bag.transcriptRelocated === true,
      filesCarried,
    };
  }
  return {
    status: "rejected",
    reason: stringValue(bag.reason),
    message: stringValue(bag.message) ?? "Couldn’t change the session directory.",
  };
}

async function enrichSessionWithGitInfo(session: SessionSummary, raw?: RawLocalSessionsBridge): Promise<SessionSummary> {
  const gitInfo = await raw?.getGitInfo?.(session.id).catch(() => undefined);
  const git = asRecord(gitInfo);
  const root = stringValue(git.root);
  const cwd = stringValue(git.cwd);
  const branch = stringValue(git.branch);
  const usableCwd = looksLikePath(cwd) ? cwd : session.cwd;
  const repoName = basename(root) ?? basename(usableCwd);

  if (!usableCwd && !repoName && !branch) return session;

  return {
    ...session,
    cwd: usableCwd,
    repo: {
      ...session.repo,
      name: session.repo?.name ?? repoName,
      branch: session.repo?.branch ?? branch,
    },
  };
}

function looksLikePath(value?: string): boolean {
  return Boolean(value && (/^(\/|~\/|[A-Za-z]:[\\/])/.test(value) || value.includes("/")));
}

function titleFromStartPrompt(prompt: string, targetKind: SessionSummary["kind"]) {
  const visiblePrompt = prompt.replace(/<uploaded_files>[\s\S]*?<\/uploaded_files>\s*/g, "").trim();
  return visiblePrompt.split("\n")[0] || (targetKind === "code" ? "General coding session" : "New session");
}

/**
 * Official local code CT.start residual does not seed title from first prompt.
 * List falls back to "General coding session"; dust generate_session_title later
 * patches titleSource:"auto". Inventing prompt-as-title (e.g. "1") blocks the
 * open-session auto-title fallback (placeholder gate fails).
 * Cowork/epitaxy may still seed first-line prompt when title omitted.
 */
function resolveStartTitle(input: StartSessionInput, targetKind: SessionSummary["kind"], message: string): string | undefined {
  if (typeof input.title === "string" && input.title.trim()) return input.title.trim();
  if (targetKind === "code") return "General coding session";
  return titleFromStartPrompt(message, targetKind);
}

function toStartPayload(input: StartSessionInput, targetKind: SessionSummary["kind"]): Record<string, unknown> {
  // Prefer explicit input.cwd (SSH remoteCwd) over workspace.cwd when both present.
  const sshConfig = input.sshConfig ?? input.workspace?.sshConfig;
  const cwd = input.cwd ?? input.workspace.cwd ?? sshConfig?.remoteCwd;
  const selectedFolders = input.userSelectedFolders?.length ? input.userSelectedFolders : cwd ? [cwd] : [];
  const permissionMode = input.permissionMode === "bypass" ? "bypassPermissions" : input.permissionMode ?? "default";
  const message = input.message ?? input.prompt;
  // Official start residual accepts images on first turn (CoworkStartSessionInput.images).
  const images = input.images?.filter((image) => typeof image?.base64 === "string" && image.base64.length > 0);
  // Official UZe/Ks residual: space sessions associate only via spaceId (not cwd).
  // Space detail onpage Bs / space_page Ys pass spaceId into LocalAgentModeSessions.start.
  const spaceId = typeof input.spaceId === "string" && input.spaceId.length > 0 ? input.spaceId : undefined;
  return {
    kind: targetKind,
    message,
    prompt: input.prompt,
    sessionId: input.sessionId,
    cwd,
    effort: input.effort,
    folders: selectedFolders,
    images: images?.length ? images : undefined,
    messageUuid: input.messageUuid,
    model: input.model,
    ...(input.agent ? { agent: input.agent } : {}),
    scheduledTaskId: input.scheduledTaskId,
    skipRedirect: input.skipRedirect,
    origin: input.origin,
    spaceId,
    userSelectedFiles: input.userSelectedFiles?.length ? input.userSelectedFiles : undefined,
    userSelectedFolders: selectedFolders.length ? selectedFolders : undefined,
    mountedProjects: input.mountedProjects?.length ? input.mountedProjects : undefined,
    permissionMode,
    sourceBranch: input.sourceBranch,
    title: resolveStartTitle(input, targetKind, message ?? ""),
    useWorktree: input.useWorktree,
    worktreeName: input.worktreeName,
    // Official Hd session.sshConfig — desktop extractStartSshConfig reads top-level + workspace.
    ...(sshConfig
      ? {
          sshConfig,
          workspace: {
            mode: input.workspace?.mode === "ssh" || Boolean(sshConfig) ? "ssh" : input.workspace?.mode,
            cwd,
            sshConfig,
            projectName: input.workspace?.projectName,
            branchName: input.workspace?.branchName,
            hasWorktree: input.workspace?.hasWorktree,
            folders: selectedFolders.length ? selectedFolders : input.workspace?.folders,
          },
        }
      : {}),
  };
}

/** Official Hd session.sshConfig — both host and sshHost residual shapes. */
function normalizeWorkspaceSshConfig(value: unknown): WorkspaceSshConfig | undefined {
  const raw = asRecord(value);
  const host = stringValue(raw.host) ?? stringValue(raw.sshHost) ?? stringValue(raw.hostName);
  if (!host) return undefined;
  return {
    host,
    hostName: stringValue(raw.hostName),
    user: stringValue(raw.user),
    port: (raw.port as number | string | undefined) ?? (raw.sshPort as number | string | undefined),
    identityFile: stringValue(raw.identityFile) ?? stringValue(raw.sshIdentityFile),
    proxyJump: stringValue(raw.proxyJump),
    remoteCwd: stringValue(raw.remoteCwd),
    sshHost: stringValue(raw.sshHost) ?? host,
    sshPort: (raw.sshPort as number | string | undefined) ?? (raw.port as number | string | undefined),
    sshIdentityFile: stringValue(raw.sshIdentityFile) ?? stringValue(raw.identityFile),
    name: stringValue(raw.name),
    id: stringValue(raw.id),
  };
}

/**
 * Official listSSHDirectory result: { entries: [{ name, path, isDirectory }], error? }.
 */
function normalizeSshDirectoryListing(value: unknown): {
  entries: Array<{ name: string; path: string; isDirectory: boolean; isFile?: boolean }>;
  error?: string | null;
} {
  const raw = asRecord(value);
  const entriesRaw = Array.isArray(raw.entries)
    ? raw.entries
    : Array.isArray(value)
      ? value
      : [];
  const entries = entriesRaw.flatMap((entry) => {
    const item = asRecord(entry);
    const name = stringValue(item.name);
    const path = stringValue(item.path) ?? stringValue(item.absPath);
    if (!name || !path) return [];
    const isDirectory = Boolean(item.isDirectory);
    return [{
      name,
      path,
      isDirectory,
      isFile: item.isFile === undefined ? !isDirectory : Boolean(item.isFile),
    }];
  });
  return {
    entries,
    error: stringValue(raw.error) ?? null,
  };
}

function normalizeTrustResult(value: unknown): WorkspaceTrustResult {
  const raw = asRecord(value);
  return {
    remote: booleanValue(raw.remote),
    sources: Array.isArray(raw.sources) ? raw.sources.filter((item): item is string => typeof item === "string") : [],
    trusted: booleanValue(raw.trusted) ?? true,
  };
}

function normalizeLocalBranches(value: unknown): GitCommandResult | string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  return normalizeGitCommandResult(value);
}

function normalizeLocalPrContent(value: unknown): import("./types").LocalPrContent | null {
  const raw = asRecord(value);
  if (!raw || Object.keys(raw).length === 0) return null;
  return {
    title: stringValue(raw.title),
    body: stringValue(raw.body),
    branch: stringValue(raw.branch),
    status: stringValue(raw.status),
    stat: stringValue(raw.stat),
    commits: stringValue(raw.commits),
  };
}

function normalizeLocalPrState(value: unknown): import("./types").LocalPrState | null {
  if (!value || typeof value !== "object") return null;
  const raw = asRecord(value);
  const number = typeof raw.number === "number" ? raw.number : undefined;
  return {
    number,
    state: stringValue(raw.state),
    title: stringValue(raw.title),
    url: stringValue(raw.url) ?? stringValue(raw.html_url),
    draft: booleanValue(raw.draft),
    merged: booleanValue(raw.merged) ?? (raw.merged_at != null ? true : undefined),
  };
}

/** Official session.prs residual list for CodeStatusGlyph / AutoArchive. */
function normalizeSessionPrRefs(value: unknown): SessionSummary["prs"] {
  if (!Array.isArray(value)) return undefined;
  const rows = value
    .map((item) => {
      const raw = asRecord(item);
      if (!raw) return null;
      const number = typeof raw.number === "number" ? raw.number : undefined;
      const url = stringValue(raw.url) ?? stringValue(raw.html_url);
      const state = stringValue(raw.state);
      const draft = booleanValue(raw.draft);
      const merged = booleanValue(raw.merged) ?? (raw.merged_at != null ? true : undefined);
      if (number == null && !url && !state && draft == null && merged == null) return null;
      return {
        number,
        state,
        title: stringValue(raw.title),
        url,
        draft,
        merged,
        repo: stringValue(raw.repo),
      };
    })
    .filter((row): row is NonNullable<typeof row> => row != null);
  return rows.length > 0 ? rows : undefined;
}

function normalizeEnvironmentMap(value: unknown): Record<string, string> {
  const raw = asRecord(value);
  const env = asRecord(raw.env ?? value);
  return Object.fromEntries(
    Object.entries(env).filter((entry): entry is [string, string] => (
      typeof entry[0] === "string" && typeof entry[1] === "string"
    )),
  );
}

function normalizeMessages(value: unknown): ChatMessage[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.map((message, index) => {
    const raw = asRecord(message);
    const author = stringValue(raw.author);
    const nestedMessage = asRecord(raw.message);
    const rawRole = stringValue(raw.role) ?? stringValue(nestedMessage.role);
    const rawType = stringValue(raw.type);
    // queue-operation residual: Tasks Qp only. Keep raw.type for Jp, but never role=user
    // (would default messageText to the raw <task-notification> XML and risk Hb paint).
    if (rawType === "queue-operation") {
      const createdAt = stringValue(raw.createdAt) ?? stringValue(raw.timestamp) ?? new Date().toISOString();
      return {
        id: stringValue(raw.id) ?? stringValue(raw.uuid) ?? stringValue(raw.message_id) ?? `msg_${index}`,
        role: "system" as const,
        text: "",
        createdAt,
        raw: message,
      };
    }
    const role = rawRole === "assistant" || rawRole === "system"
      ? rawRole
      : author === "assistant"
        ? "assistant"
        : author === "system"
          ? "system"
          : rawType === "assistant" || rawType === "result"
            ? "assistant"
            : rawType === "system" || rawType === "error"
              ? "system"
          : "user";
    const createdAt = stringValue(raw.createdAt) ?? stringValue(raw.timestamp) ?? new Date().toISOString();
    return {
      id: stringValue(raw.id) ?? stringValue(raw.uuid) ?? stringValue(raw.message_id) ?? `msg_${index}`,
      role,
      text: messageText(raw),
      createdAt,
      raw: message,
    };
  });
}

function normalizePendingToolPermissions(value: unknown, fallbackSessionId: string): SessionSummary["pendingToolPermissions"] {
  if (!Array.isArray(value)) return undefined;
  type PendingToolPermission = NonNullable<SessionSummary["pendingToolPermissions"]>[number];
  return value
    .map<PendingToolPermission | null>((item) => {
      const raw = asRecord(item);
      const requestId = stringValue(raw.requestId) ?? stringValue(raw.request_id) ?? stringValue(raw.toolUseId) ?? stringValue(raw.tool_use_id);
      if (!requestId) return null;
      return {
        alwaysAllowScope: stringValue(raw.alwaysAllowScope) ?? stringValue(raw.always_allow_scope) ?? stringValue(raw.permissionScope) ?? stringValue(raw.permission_scope),
        decisionReason: stringValue(raw.decisionReason) ?? stringValue(raw.decision_reason),
        description: stringValue(raw.description),
        hasAlwaysAllow: booleanValue(raw.hasAlwaysAllow) ?? booleanValue(raw.has_always_allow),
        input: raw.input,
        requestId,
        sessionId: stringValue(raw.sessionId) ?? stringValue(raw.session_id) ?? fallbackSessionId,
        suggestions: raw.suggestions,
        toolName: stringValue(raw.toolName) ?? stringValue(raw.tool_name) ?? "Tool",
        toolUseId: stringValue(raw.toolUseId) ?? stringValue(raw.tool_use_id) ?? requestId,
      };
    })
    .filter((request): request is PendingToolPermission => Boolean(request));
}

function messageText(raw: Record<string, unknown>): string {
  const direct = stringValue(raw.text) ?? stringValue(raw.content) ?? stringValue(raw.result) ?? stringValue(raw.error);
  if (direct) return direct;
  const nestedMessage = asRecord(raw.message);
  const nestedDirect = stringValue(nestedMessage.text) ?? stringValue(nestedMessage.content);
  if (nestedDirect) return nestedDirect;
  const nestedItems = Array.isArray(nestedMessage.content) ? nestedMessage.content : [];
  const nestedText = transcriptItemsText(nestedItems);
  if (nestedText) return nestedText;
  const items = Array.isArray(raw.items) ? raw.items : Array.isArray(raw.content) ? raw.content : [];
  return transcriptItemsText(items);
}

function transcriptItemsText(items: unknown[]): string {
  return items
    .map((item) => {
      const record = asRecord(item);
      const kind = stringValue(record.kind) ?? stringValue(record.type);
      if (kind === "text" || kind === "error") {
        return stringValue(record.text) ?? stringValue(record.content);
      }
      if (kind === "bash") {
        const command = stringValue(record.command);
        const output = stringValue(record.output);
        return [command ? `$ ${command}` : undefined, output].filter(Boolean).join("\n");
      }
      if (kind === "event") return stringValue(record.content);
      return undefined;
    })
    .filter((text): text is string => Boolean(text))
    .join("\n\n");
}


function normalizeGitCommandResult(value: unknown): GitCommandResult {
  if (typeof value === "string") return { ok: true, success: true, stdout: value, stderr: "" };
  const raw = asRecord(value);
  return {
    ok: raw.ok === true || raw.success === true,
    success: raw.success === true || raw.ok === true,
    stdout: stringValue(raw.stdout) ?? "",
    stderr: stringValue(raw.stderr) ?? "",
    error: stringValue(raw.error),
    code: raw.code,
  };
}

/** Official UI enum: Ok="ok", Conflict="conflict", Denied="denied". */
function normalizeWriteSessionFileResult(value: unknown): WriteSessionFileResult | null {
  if (value == null) return null;
  if (typeof value === "string") {
    // Legacy desktop returned written path string — treat as ok without hash.
    return value.length > 0 ? { status: "ok", absPath: value } : null;
  }
  if (typeof value !== "object") return null;
  const raw = asRecord(value);
  const statusRaw = stringValue(raw.status)?.toLowerCase();
  const status: WriteSessionFileResult["status"] =
    statusRaw === "conflict" || statusRaw === "denied" || statusRaw === "ok"
      ? statusRaw
      : stringValue(raw.hash) || stringValue(raw.absPath)
        ? "ok"
        : "denied";
  return {
    status,
    hash: stringValue(raw.hash),
    currentHash: stringValue(raw.currentHash),
    absPath: stringValue(raw.absPath) ?? stringValue(raw.path),
  };
}

/**
 * File preview reads (readFileAtCwd / readSessionFile / readLocalFile):
 * - success: utf8 string or `{ contents|content|stdout|text }`
 * - too large: `{ tooLarge, size }`
 * - directory: `{ isDirectory: true, error? }`
 * Do not force through GitCommandResult (drops contents / isDirectory).
 */
function normalizeFileReadResult(value: unknown): string | Record<string, unknown> | null {
  if (value == null) return null;
  if (typeof value === "string") return value;
  if (typeof value !== "object") return value == null ? null : String(value);
  const raw = asRecord(value);
  if (raw.isDirectory === true) {
    return {
      path: stringValue(raw.path) ?? stringValue(raw.absPath),
      absPath: stringValue(raw.absPath) ?? stringValue(raw.path),
      isDirectory: true,
      error: stringValue(raw.error) ?? "Cannot preview a directory",
    };
  }
  if (raw.tooLarge === true) {
    return {
      path: stringValue(raw.path) ?? stringValue(raw.absPath),
      absPath: stringValue(raw.absPath) ?? stringValue(raw.path),
      size: typeof raw.size === "number" ? raw.size : undefined,
      tooLarge: true,
    };
  }
  const contents =
    stringValue(raw.contents) ??
    stringValue(raw.content) ??
    stringValue(raw.stdout) ??
    stringValue(raw.text);
  if (contents != null) {
    return {
      ...raw,
      contents,
      absPath: stringValue(raw.absPath) ?? stringValue(raw.path),
      path: stringValue(raw.path) ?? stringValue(raw.absPath),
    };
  }
  if (stringValue(raw.error)) {
    return {
      path: stringValue(raw.path) ?? stringValue(raw.absPath),
      absPath: stringValue(raw.absPath) ?? stringValue(raw.path),
      error: stringValue(raw.error),
    };
  }
  // Preserve unknown structured payloads rather than emptying them.
  return raw;
}

/** Official H7i / aOt: `{ oldText, newText } | null` (not GitCommandResult). */

/** Official H$A comparison from LocalSessions.getGitDiff (not GitCommandResult). */
function normalizeOfficialGitDiffComparison(value: unknown): OfficialGitDiffComparison | null {
  if (value == null || typeof value !== 'object') return null;
  const raw = asRecord(value);
  if (!Array.isArray(raw.files)) {
    // Legacy: raw git stdout bridge — cannot build structured comparison here.
    return null;
  }
  const files = raw.files
    .map((item) => {
      const file = asRecord(item);
      const filename = stringValue(file.filename);
      if (!filename) return null;
      return {
        filename,
        status: stringValue(file.status) ?? 'modified',
        additions: typeof file.additions === 'number' ? file.additions : 0,
        deletions: typeof file.deletions === 'number' ? file.deletions : 0,
        changes: typeof file.changes === 'number' ? file.changes : 0,
        patch: stringValue(file.patch),
        previous_filename: stringValue(file.previous_filename),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  return {
    base_ref: stringValue(raw.base_ref) ?? '',
    head_ref: stringValue(raw.head_ref) ?? '',
    merge_base: stringValue(raw.merge_base) ?? '',
    files,
    ahead_by: typeof raw.ahead_by === 'number' ? raw.ahead_by : 0,
    behind_by: typeof raw.behind_by === 'number' ? raw.behind_by : 0,
    total_commits: typeof raw.total_commits === 'number' ? raw.total_commits : 0,
  };
}
function normalizeDiffFileContentResult(value: unknown): DiffFileContentResult {
  if (value == null) return null;
  if (typeof value !== "object") return null;
  const raw = asRecord(value);
  const oldText =
    raw.oldText === null ? null : typeof raw.oldText === "string" ? raw.oldText : null;
  const newText =
    raw.newText === null ? null : typeof raw.newText === "string" ? raw.newText : null;
  // Accept legacy git-show bridge shape during migration: { ok, stdout } as oldText only.
  if (oldText === null && newText === null && typeof raw.stdout === "string") {
    return { oldText: raw.stdout, newText: null };
  }
  if (oldText === null && newText === null) return null;
  return { oldText, newText };
}

/** Official fe.getAgents — keep host source; do not remap local → user. */
function normalizeLocalAgentCatalog(value: unknown): LocalAgentCatalogRow[] {
  if (!Array.isArray(value)) return [];
  const out: LocalAgentCatalogRow[] = [];
  for (const item of value) {
    const raw = asRecord(item);
    const name = stringValue(raw.name);
    if (!name) continue;
    out.push({
      description: stringValue(raw.description) ?? undefined,
      name,
      source: stringValue(raw.source) ?? undefined,
    });
  }
  return out;
}

function normalizeSupportedCommands(value: unknown): SlashCommand[] {
  if (!Array.isArray(value)) return [];
  const commands: SlashCommand[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const raw = asRecord(item);
    const name = typeof item === "string" ? item : stringValue(raw.name) ?? stringValue(raw.command) ?? stringValue(raw.label);
    const normalizedName = name?.replace(/^\/+/, "").trim();
    if (!normalizedName || seen.has(normalizedName)) continue;
    seen.add(normalizedName);
    const aliases = Array.isArray(raw.aliases) ? raw.aliases.filter((alias): alias is string => typeof alias === "string" && alias.length > 0) : undefined;
    commands.push({
      aliases,
      argumentHint: stringValue(raw.argumentHint) ?? stringValue(raw.argument_hint),
      description: stringValue(raw.description) ?? stringValue(raw.skillDescription) ?? stringValue(raw.skill_description),
      name: normalizedName,
      scope: stringValue(raw.scope),
    });
  }
  return commands;
}

function normalizeCodeStats(value: unknown): CodeStats | null {
  if (!value) return null;
  const raw = asRecord(value);
  const dailyActivity = Array.isArray(raw.dailyActivity)
    ? raw.dailyActivity.map((item) => {
      const entry = asRecord(item);
      return {
        date: stringValue(entry.date) ?? new Date().toISOString().slice(0, 10),
        messageCount: numberValue(entry.messageCount),
        sessionCount: numberValue(entry.sessionCount),
        toolCallCount: numberValue(entry.toolCallCount),
      };
    })
    : [];
  const dailyModelTokens = Array.isArray(raw.dailyModelTokens)
    ? raw.dailyModelTokens.map((item) => {
      const entry = asRecord(item);
      return {
        date: stringValue(entry.date) ?? new Date().toISOString().slice(0, 10),
        tokensByModel: numberRecord(entry.tokensByModel),
      };
    })
    : [];
  const rawModelUsage = asRecord(raw.modelUsage);
  const modelUsage: CodeStats["modelUsage"] = {};
  for (const [model, usage] of Object.entries(rawModelUsage)) {
    const item = asRecord(usage);
    modelUsage[model] = {
      cacheCreationInputTokens: numberValue(item.cacheCreationInputTokens),
      cacheReadInputTokens: numberValue(item.cacheReadInputTokens),
      inputTokens: numberValue(item.inputTokens),
      outputTokens: numberValue(item.outputTokens),
    };
  }
  const streaks = asRecord(raw.streaks);
  return {
    dailyActivity,
    dailyModelTokens,
    modelUsage,
    peakActivityHour: raw.peakActivityHour === null ? null : numberValue(raw.peakActivityHour),
    streaks: {
      currentStreak: numberValue(streaks.currentStreak),
      longestStreak: numberValue(streaks.longestStreak),
    },
  };
}

function normalizeOfficialContextUsageResult(value: unknown): ContextUsage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  // CLI residual may emit rawMaxTokens and/or maxTokens (analyzeContextUsage return).
  if (
    !("rawMaxTokens" in raw)
    && !("raw_max_tokens" in raw)
    && !("maxTokens" in raw)
    && !("max_tokens" in raw)
  ) {
    return null;
  }
  return normalizeContextUsage(raw);
}

function normalizeContextUsage(value: unknown): ContextUsage | null {
  if (!value) return null;
  const raw = asRecord(value);
  const totalTokens = numberValue(raw.totalTokens ?? raw.total_tokens);
  // Prefer positive max from rawMaxTokens / maxTokens (CLI residual uses both).
  const rawMaxTokens =
    numberValue(raw.rawMaxTokens ?? raw.raw_max_tokens ?? raw.maxTokens ?? raw.max_tokens) || null;
  const categories = ensureFreeSpaceContextCategories(normalizeContextCategories(raw.categories), rawMaxTokens, totalTokens);
  const reportedPercentage = typeof raw.percentage === "number" && Number.isFinite(raw.percentage)
    ? raw.percentage
    : undefined;
  const percentage = reportedPercentage !== undefined
    ? reportedPercentage
    : rawMaxTokens && totalTokens >= 0
      ? Math.round(Math.max(0, Math.min(1, totalTokens / rawMaxTokens)) * 100)
      : undefined;
  return {
    agents: normalizeContextAgentRows(raw.agents),
    cacheCreationInputTokens: numberValue(raw.cacheCreationInputTokens ?? raw.cache_creation_input_tokens),
    cacheReadInputTokens: numberValue(raw.cacheReadInputTokens ?? raw.cache_read_input_tokens),
    categories,
    inputTokens: numberValue(raw.inputTokens ?? raw.input_tokens),
    mcpTools: normalizeContextMcpToolRows(raw.mcpTools ?? raw.mcp_tools),
    memoryFiles: normalizeContextMemoryRows(raw.memoryFiles ?? raw.memory_files),
    messages: numberValue(raw.messages),
    outputTokens: numberValue(raw.outputTokens ?? raw.output_tokens),
    percentage,
    rawMaxTokens,
    toolCallCount: numberValue(raw.toolCallCount ?? raw.tool_call_count),
    totalTokens,
  };
}

function normalizeContextCategories(value: unknown): ContextUsage["categories"] {
  if (!Array.isArray(value)) return undefined;
  return value.map((item) => {
    const raw = asRecord(item);
    return {
      name: stringValue(raw.name) ?? "Input",
      tokens: numberValue(raw.tokens),
    };
  }).filter((item) => item.tokens > 0 || item.name === "Free space");
}

/** CLI / Ku residual: Free space last so the bar is used/max, not used-only full blue. */
function ensureFreeSpaceContextCategories(
  categories: ContextUsage["categories"],
  rawMaxTokens: number | null | undefined,
  totalTokens: number,
): ContextUsage["categories"] {
  if (!rawMaxTokens || rawMaxTokens <= 0) return categories?.filter((row) => row.name !== "Free space");
  const rows = [...(categories ?? [])].filter((row) => row.name !== "Free space");
  let actualUsage = 0;
  let reserved = 0;
  for (const row of rows) {
    if (/\(deferred\)$/i.test(row.name)) continue;
    if (row.name === "Autocompact buffer" || row.name === "Compact buffer") {
      reserved += row.tokens;
      continue;
    }
    actualUsage += row.tokens;
  }
  if (actualUsage <= 0 && totalTokens > 0) actualUsage = totalTokens;
  const freeTokens = Math.max(0, rawMaxTokens - actualUsage - reserved);
  return [...rows, { name: "Free space", tokens: freeTokens }];
}

function normalizeContextMcpToolRows(value: unknown): ContextUsage["mcpTools"] {
  if (!Array.isArray(value)) return undefined;
  return value.map((item) => {
    const raw = asRecord(item);
    return {
      name: stringValue(raw.name) ?? "",
      serverName: stringValue(raw.serverName ?? raw.server_name) ?? "",
      tokens: numberValue(raw.tokens),
    };
  }).filter((item) => item.name || item.serverName || item.tokens > 0);
}

function normalizeContextMemoryRows(value: unknown): ContextUsage["memoryFiles"] {
  if (!Array.isArray(value)) return undefined;
  return value.map((item) => {
    const raw = asRecord(item);
    return {
      path: stringValue(raw.path) ?? "",
      tokens: numberValue(raw.tokens),
    };
  }).filter((item) => item.path || item.tokens > 0);
}

function normalizeContextAgentRows(value: unknown): ContextUsage["agents"] {
  if (!Array.isArray(value)) return undefined;
  return value.map((item) => {
    const raw = asRecord(item);
    return {
      agentType: stringValue(raw.agentType ?? raw.agent_type) ?? "",
      tokens: numberValue(raw.tokens),
    };
  }).filter((item) => item.agentType || item.tokens > 0);
}

function normalizeEffort(value: unknown): "low" | "medium" | "high" | "xhigh" | "max" | null {
  return value === "low" || value === "medium" || value === "high" || value === "xhigh" || value === "max" ? value : null;
}

/**
 * Official get_settings.applied (CLI 2.7.16+): effort + effortLevels + ultracodeOfferable.
 * Accepts legacy string returns ("high") and new object returns from the desktop handler.
 */
function normalizeEffortApplied(value: unknown): import("./types").EffortApplied {
  const raw = asRecord(value);
  if (typeof value === "string") return { effort: value, effortLevels: null, ultracodeOfferable: null };
  const effort = stringValue(raw.effort) ?? "medium";
  const effortLevels = Array.isArray(raw.effortLevels)
    ? (raw.effortLevels as unknown[]).filter((v): v is string => typeof v === "string")
    : null;
  const ultracodeOfferable = typeof raw.ultracodeOfferable === "boolean" ? raw.ultracodeOfferable : null;
  return { effort, effortLevels: effortLevels && effortLevels.length > 0 ? effortLevels : null, ultracodeOfferable };
}

function normalizeShellPtyStartResult(value: unknown, bufferValue: unknown): ShellPtyStartResult {
  const raw = asRecord(value);
  if (value === true || raw.ok === true || raw.success === true) {
    return { ok: true, buffered: stringValue(raw.buffered) ?? String(bufferValue ?? "") };
  }
  return { ok: false, error: stringValue(raw.error) ?? "Failed to start shell" };
}

function normalizeShellPtyEvent(event: unknown): ShellPtyEvent | null {
  const raw = asRecord(event);
  const sessionId = stringValue(raw.sessionId);
  const type = stringValue(raw.type);
  if (!sessionId || !type) return null;
  if (type === "shell_pty_data" || type === "pty-data") {
    return { type: "shell_pty_data", sessionId, data: stringValue(raw.data) ?? "" };
  }
  if (type === "shell_pty_close" || type === "pty-exit") {
    return { type: "shell_pty_close", sessionId, code: raw.code, signal: raw.signal };
  }
  return null;
}

function normalizeScheduledTasks(items: unknown): ScheduledTaskSummary[] {
  return (Array.isArray(items) ? items : []).map(normalizeScheduledTask);
}

function normalizeScheduledTask(item: unknown): ScheduledTaskSummary {
  const raw = asRecord(item);
  const id = stringValue(raw.id) ?? stringValue(raw.name) ?? `task_${Date.now()}`;
  const enabled = raw.enabled === true || raw.status === "enabled";
  const spaceId = stringValue(raw.spaceId) ?? stringValue(raw.space_id);
  return {
    id,
    title: stringValue(raw.title) ?? stringValue(raw.name) ?? id,
    schedule: stringValue(raw.schedule) ?? stringValue(raw.cronExpression) ?? stringValue(raw.cron_expression) ?? "Manual",
    enabled,
    description: stringValue(raw.description),
    prompt: stringValue(raw.prompt),
    cronExpression: stringValue(raw.cronExpression) ?? stringValue(raw.cron_expression),
    cwd: stringValue(raw.cwd),
    nextRunAt: stringValue(raw.nextRunAt) ?? stringValue(raw.next_run_at),
    fireAt: stringValue(raw.fireAt) ?? stringValue(raw.fire_at),
    lastRunAt: stringValue(raw.lastRunAt) ?? stringValue(raw.last_run_at),
    disableJitter: raw.disableJitter === true || raw.disable_jitter === true ? true : undefined,
    jitterSeconds: typeof raw.jitterSeconds === "number"
      ? raw.jitterSeconds
      : typeof raw.jitter_seconds === "number"
        ? raw.jitter_seconds
        : undefined,
    useWorktree: Boolean(raw.useWorktree),
    sourceBranch: stringValue(raw.sourceBranch),
    permissionMode: raw.permissionMode as ScheduledTaskSummary["permissionMode"],
    model: stringValue(raw.model),
    approvedPermissions: Array.isArray(raw.approvedPermissions) ? raw.approvedPermissions as Array<{ toolName: string }> : undefined,
    chromeAllowedDomains: Array.isArray(raw.chromeAllowedDomains) ? raw.chromeAllowedDomains.filter((domain): domain is string => typeof domain === "string") : undefined,
    chromePermissionMode: stringValue(raw.chromePermissionMode),
    userSelectedFolders: Array.isArray(raw.userSelectedFolders) ? raw.userSelectedFolders.filter((path): path is string => typeof path === "string") : undefined,
    spaceId: spaceId && spaceId.length > 0 ? spaceId : undefined,
    missedRuns: Array.isArray(raw.missedRuns)
      ? raw.missedRuns.filter((run): run is string | { time: string; reason?: string } => typeof run === "string" || Boolean(asRecord(run).time))
      : undefined,
  };
}

async function getWorkspaceContext(web: RawClaudeWebBridge): Promise<WorkspaceContext> {
  const [codeSessionsRaw, agentSessionsRaw, codeProjectsRaw, agentProjectsRaw] = await Promise.all([
    web.LocalSessions?.getAll?.().catch(() => []),
    web.LocalAgentModeSessions?.getAll?.().catch(() => []),
    (web.LocalSessions?.getDetectedProjects?.() ?? Promise.resolve([])).catch(() => []),
    (web.LocalAgentModeSessions?.getDetectedProjects?.() ?? Promise.resolve([])).catch(() => []),
  ]);
  const sessions = [
    ...normalizeSessionList(codeSessionsRaw, "code"),
    ...normalizeSessionList(agentSessionsRaw, "epitaxy"),
  ];
  const detectedProjects = [
    ...normalizeDetectedProjectList(codeProjectsRaw, "code"),
    ...normalizeDetectedProjectList(agentProjectsRaw, "epitaxy"),
  ];
  const current = sessions.find((session) => session.cwd)
    ?? detectedProjects.find((project) => project.cwd)
    ?? sessions[0]
    ?? detectedProjects[0];
  return current ? {
    mode: "local",
    projectName: current.repo?.name ?? basename(current.cwd) ?? emptyWorkspace.projectName,
    branchName: current.repo?.branch ?? emptyWorkspace.branchName,
    hasWorktree: Boolean(current.hasWorktree),
    cwd: current.cwd,
  } : emptyWorkspace;
}

function normalizePreferences(value: unknown): DesktopPreferences {
  // Official hYt shows only when keepAwakeEnabled is defined on AppPreferences.
  // Desktop SettingsStore defaults it to false; normalize so web always sees the key.
  const prefs = (asRecord(value) ?? {}) as DesktopPreferences;
  return {
    ...prefs,
    keepAwakeEnabled: prefs.keepAwakeEnabled === true,
    quickEntryShortcut: prefs.quickEntryShortcut,
    quickEntryDictationShortcut: prefs.quickEntryDictationShortcut,
  };
}

function repoInfo(raw: Record<string, unknown>, cwd?: string): SessionSummary["repo"] {
  const repo = asRecord(raw.repoInfo) ?? asRecord(raw.repo);
  const name = stringValue(repo?.name) ?? basename(cwd);
  const owner = stringValue(asRecord(repo?.owner)?.login) ?? stringValue(repo?.owner);
  const branch = stringValue(repo?.branch) ?? stringValue(raw.branch) ?? stringValue(raw.sourceBranch);
  return {
    name: owner && name ? `${owner}/${name}` : name,
    branch,
  };
}

function isRunning(raw: Record<string, unknown>): boolean {
  if (typeof raw.isRunning === "boolean") return raw.isRunning;
  if (raw.stopped === true) return false;
  const status = stringValue(raw.sessionStatus) ?? stringValue(raw.visibility);
  return status === "running" || status === "pending" || status === "requires_action";
}

function hasWorktree(raw: Record<string, unknown>, original: Record<string, unknown>): boolean {
  if (typeof raw.hasWorktree === "boolean") return raw.hasWorktree;
  if (typeof original.hasWorktree === "boolean") return original.hasWorktree;
  if (typeof raw.useWorktree === "boolean") return raw.useWorktree;
  if (typeof original.useWorktree === "boolean") return original.useWorktree;
  return Boolean(stringValue(raw.worktreeName) ?? stringValue(original.worktreeName) ?? stringValue(raw.worktreePath) ?? stringValue(original.worktreePath));
}

function firstMessageText(value: unknown): string | undefined {
  if (!Array.isArray(value)) return undefined;
  const first = asRecord(value[0]);
  return stringValue(first?.text) ?? stringValue(first?.content);
}

function firstString(value: unknown): string | undefined {
  return Array.isArray(value) ? value.find((item): item is string => typeof item === "string" && item.length > 0) : undefined;
}

function timestampValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || value.length === 0) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function relativeLabel(timestamp: number): string {
  const delta = Date.now() - timestamp;
  if (delta < 60_000) return "刚刚";
  if (delta < 86_400_000) return "今天";
  if (delta < 172_800_000) return "昨天";
  return new Date(timestamp).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
}

function basename(value?: string): string | undefined {
  if (!value) return undefined;
  return value.split(/[\\/]/).filter(Boolean).at(-1);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Official mapper M hardcodes type:"local"; remote mapper `r ? "bridge" : "remote"`.
 * Persist onto existing SessionSummary.sessionType. Code host defaults "local"
 * when raw.type is missing.
 */
function mappedOfficialSessionType(
  raw: Record<string, unknown>,
  original: Record<string, unknown>,
  kind: SessionSummary["kind"],
): string | undefined {
  const explicit = stringValue(raw.type) ?? stringValue(raw.sessionType) ?? stringValue(original.type) ?? stringValue(original.sessionType);
  if (explicit === "local" || explicit === "remote" || explicit === "bridge") return explicit;
  const cwd = stringValue(raw.originCwd) ?? stringValue(raw.cwd) ?? stringValue(original.originCwd) ?? stringValue(original.cwd);
  if (cwd?.startsWith("remote-control:")) return "bridge";
  if (kind === "code") return "local";
  return explicit;
}

function normalizeStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.length > 0) : [];
}

function normalizeProjectFileListVersion(value: unknown): string | number | undefined {
  if (typeof value === "string" && value.length > 0) return value;
  return numberOrUndefined(value);
}

function normalizeProjectFilePaths(value: unknown): string[] {
  if (typeof value === "string") {
    return value.split(/\r?\n/).filter((line) => line.length > 0);
  }
  return normalizeStringArray(value);
}

function rawArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function normalizeLocalFileEntries(value: unknown, parentPath: string): LocalFileEntry[] {
  const entries: LocalFileEntry[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    if (typeof item === "string" && item.length > 0) {
      entries.push({ name: basename(item) ?? item, path: item, isFile: true, isDirectory: false });
      continue;
    }
    const raw = asRecord(item);
    const entryPath = stringValue(raw.path) ?? joinPath(parentPath, stringValue(raw.name));
    const name = stringValue(raw.name) ?? basename(entryPath);
    if (!entryPath || !name) continue;
    const isDirectory = Boolean(raw.isDirectory ?? raw.directory ?? (raw.type === "directory" || raw.kind === "directory"));
    entries.push({
      name,
      path: entryPath,
      isDirectory,
      isFile: Boolean(raw.isFile ?? raw.file ?? !isDirectory),
      modifiedAt: stringValue(raw.modifiedAt) ?? stringValue(raw.mtime),
      size: typeof raw.size === "number" && Number.isFinite(raw.size) ? raw.size : undefined,
    });
  }
  return entries;
}

function joinPath(parentPath: string, name?: string) {
  if (!name) return undefined;
  if (/^(\/|~\/|[A-Za-z]:[\\/])/.test(name)) return name;
  const separator = parentPath.includes("\\") && !parentPath.includes("/") ? "\\" : "/";
  return `${parentPath.replace(/[\\/]+$/, "")}${separator}${name}`;
}

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

/** Official c119 `O?.loops` — only persist host list; empty → omit. */
function normalizeComposerLoops(value: unknown): SessionSummary["loops"] | undefined {
  if (!Array.isArray(value)) return undefined;
  const loops = value.flatMap((item) => {
    const raw = asRecord(item);
    const id = stringValue(raw.id);
    if (!id) return [];
    return [{
      id,
      createdAt: numberOrUndefined(raw.createdAt),
      cron: stringValue(raw.cron),
      humanSchedule: stringValue(raw.humanSchedule),
      nextRunAt: numberOrUndefined(raw.nextRunAt),
      prompt: stringValue(raw.prompt),
    }];
  });
  return loops.length > 0 ? loops : undefined;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function numberOrUndefined(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function numberRecord(value: unknown): Record<string, number> {
  const raw = asRecord(value);
  const result: Record<string, number> = {};
  for (const [key, item] of Object.entries(raw)) result[key] = numberValue(item);
  return result;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? value as Record<string, unknown> : {};
}
