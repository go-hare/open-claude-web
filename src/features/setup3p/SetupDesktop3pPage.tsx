import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import type { RouteViewProps } from "../../app/routes";
import { useCurrentLocale } from "../../i18n/footerMenuMessages";
import {
  computeBootstrapLockState,
  setup3pBridge,
  type BootstrapState,
  type SetupConfigEntry,
  type SetupPlatform,
} from "./setup3pBridge";
import {
  SETUP_CATEGORY_MAP,
  extractFirewallHostGroups,
  filterFieldsByQuery,
  formatFirewallAllowlistTxt,
  hasSensitiveValues,
  normalizeBagForWrite,
  redactSensitiveBag,
  validateSetupBag,
  type SetupBag,
  type SetupCategoryId,
  type SetupFieldIssue,
} from "./setup3pSchema";
import { ConfigNamePromptDialog, SetupConfigSelector, SetupExportMenu, type ConfigPromptKind, type ConfigPromptState } from "./SetupConfigSelector";
import { SetupConnectionSection } from "./SetupConnectionSection";
import { SetupConnectorsSection } from "./SetupConnectorsSection";
import { SetupFirewallSection } from "./SetupFirewallSection";
import { SetupFooterBar, SetupSearchResults, SetupSidebarNav } from "./SetupFieldPrimitives";
import {
  ApplyChangesModal,
  DiscardChangesModal,
  SetupCategoryHeader,
  SetupStatusShell,
  parseImportedSetupFile,
  sanitizeFilename,
  triggerBrowserDownload,
  type PendingDiscardAction,
} from "./SetupModals";
import { SetupPluginsSection } from "./SetupPluginsSection";
import { SetupAppearanceSection, SetupLimitsSection, SetupSandboxSection, SetupTelemetrySection } from "./SetupPolicySections";
import { SetupRemoteSourceSection } from "./SetupRemoteSourceSection";

export { computeBootstrapLockState };

const DOT_CLAUDE_CONFIG_IDS = new Set(["dot-claude-cli", "d07c1a4d-e000-4000-8000-0000000000c1"]);
const stableJson = (bag: SetupBag) => JSON.stringify(normalizeBagForWrite(bag));
const countByCategory = (issues: SetupFieldIssue[]) => {
  const map = new Map<SetupCategoryId, number>();
  for (const issue of issues) map.set(issue.category, (map.get(issue.category) ?? 0) + 1);
  return map;
};

/**
 * Route: /setup-desktop-3p
 * Native 1:1 implementation of official 2.31226.1 `Hn` (c71860c77-D_5H5Q2a.js).
 */
export function SetupDesktop3pPage(_props: RouteViewProps) {
  const isZh = useCurrentLocale().startsWith("zh");

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [entries, setEntries] = useState<SetupConfigEntry[]>([]);
  const [appliedId, setAppliedId] = useState("");
  const [currentId, setCurrentId] = useState("");
  const [isManaged, setIsManaged] = useState(false);
  const [platform, setPlatform] = useState<SetupPlatform>("darwin");

  const [savedBag, setSavedBag] = useState<SetupBag>({});
  const [draftBag, setDraftBag] = useState<SetupBag>({});
  const [bootstrapState, setBootstrapState] = useState<BootstrapState | null>(null);

  const [activeCategory, setActiveCategory] = useState<SetupCategoryId>("connection");
  const [searchQuery, setSearchQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [pendingDiscard, setPendingDiscard] = useState<PendingDiscardAction>(null);
  const [promptState, setPromptState] = useState<ConfigPromptState>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const readConfigOrThrow = useCallback(async (id: string): Promise<SetupBag> => {
    const read = await setup3pBridge.readConfig(id);
    if (!read.ok) throw new Error(read.error ?? "Failed to read configuration");
    return read.config ?? {};
  }, []);

  const applyLoadedConfig = useCallback((id: string, bag: SetupBag) => {
    setCurrentId(id);
    setSavedBag(bag);
    setDraftBag(bag);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setBannerError(null);
    try {
      const list = await setup3pBridge.listConfigs();
      setEntries(list.entries);
      setAppliedId(list.appliedId);
      setIsManaged(list.isManaged);
      setPlatform(list.platform);
      if (list.isManaged) {
        applyLoadedConfig("", list.managedConfig ?? {});
      } else {
        const targetId = list.appliedId || list.entries[0]?.id || "";
        if (targetId) {
          applyLoadedConfig(targetId, await readConfigOrThrow(targetId));
        } else {
          applyLoadedConfig("", {});
        }
      }
    } catch (error) {
      setLoadFailed(true);
      setBannerError(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, [applyLoadedConfig, readConfigOrThrow]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    let cancelled = false;
    void setup3pBridge.getInitialBootstrapStateState().then((s) => { if (!cancelled) setBootstrapState(s); }).catch(() => {});
    const unsub = setup3pBridge.subscribeBootstrapState((s) => { if (!cancelled) setBootstrapState(s); });
    return () => { cancelled = true; unsub(); };
  }, []);

  const dirty = useMemo(() => stableJson(draftBag) !== stableJson(savedBag), [draftBag, savedBag]);

  useEffect(() => {
    if (!dirty || isManaged) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, isManaged]);

  const validation = useMemo(() => validateSetupBag(draftBag), [draftBag]);
  const sensitive = useMemo(() => hasSensitiveValues(draftBag), [draftBag]);
  const { effectiveBootstrapState, bootstrapConfigured, lockedKeys } = useMemo(
    () =>
      computeBootstrapLockState({
        isManaged,
        currentId,
        appliedId,
        bootstrapState,
        draftBag,
      }),
    [appliedId, bootstrapState, currentId, draftBag, isManaged],
  );

  const isDotClaudeMode = useMemo(
    () => DOT_CLAUDE_CONFIG_IDS.has(currentId) || (entries.length === 1 && DOT_CLAUDE_CONFIG_IDS.has(entries[0].id)),
    [currentId, entries],
  );
  const currentName = entries.find((entry) => entry.id === currentId)?.name ?? "claude-3p-config";

  const patchDraft = useCallback((patch: Partial<SetupBag>) => {
    setDraftBag((prev) => ({ ...prev, ...patch }));
    setBannerError(null);
  }, []);

  const refreshListMeta = useCallback(async () => {
    const list = await setup3pBridge.listConfigs();
    setEntries(list.entries);
    setAppliedId(list.appliedId);
    setIsManaged(list.isManaged);
    setPlatform(list.platform);
    return list;
  }, []);

  const runBusy = useCallback(async (task: () => Promise<void>) => {
    setBusy(true);
    setBannerError(null);
    try {
      await task();
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }, []);

  // Read target config BEFORE updating currentId so failed reads never pair mismatched state
  const performSwitch = useCallback(
    async (targetId: string) => {
      if (!targetId || targetId === currentId) return;
      await runBusy(async () => {
        applyLoadedConfig(targetId, await readConfigOrThrow(targetId));
      });
    },
    [applyLoadedConfig, currentId, readConfigOrThrow, runBusy],
  );

  const requestSwitchTo = useCallback((targetId: string) => {
    if (targetId === currentId) return;
    if (dirty) setPendingDiscard({ kind: "switch", targetId });
    else void performSwitch(targetId);
  }, [currentId, dirty, performSwitch]);

  const requestPrompt = useCallback((kind: ConfigPromptKind, initial: string) => {
    if (kind !== "rename" && dirty) setPendingDiscard({ kind, initial });
    else setPromptState({ kind, initial });
  }, [dirty]);

  const requestImport = useCallback(() => {
    if (isDotClaudeMode) {
      setBannerError(isZh ? "当前处于 ~/.claude/settings.json 实时 CLI 配置模式，不支持通过导入覆盖。" : "Import is disabled because ~/.claude/settings.json is your live CLI configuration.");
      return;
    }
    if (dirty) setPendingDiscard({ kind: "import" });
    else importInputRef.current?.click();
  }, [dirty, isDotClaudeMode, isZh]);

  const onConfirmDiscard = useCallback((action: Exclude<PendingDiscardAction, null>) => {
    setPendingDiscard(null);
    if (action.kind === "switch") { void performSwitch(action.targetId); return; }
    setDraftBag(savedBag);
    setBannerError(null);
    if (action.kind === "new" || action.kind === "duplicate") setPromptState({ kind: action.kind, initial: action.initial });
    else if (action.kind === "import") importInputRef.current?.click();
  }, [performSwitch, savedBag]);

  const onSaveChanges = useCallback(async () => {
    if (isManaged || !currentId || validation.invalidFields.length > 0) return;
    await runBusy(async () => {
      const normalized = normalizeBagForWrite(draftBag);
      const res = await setup3pBridge.writeConfig(currentId, normalized);
      if (!res.ok) {
        setBannerError(res.error ?? (isZh ? "保存配置失败" : "Failed to save configuration"));
        return;
      }
      setSavedBag(normalized);
      setDraftBag(normalized);
      await refreshListMeta();
    });
  }, [currentId, draftBag, isManaged, isZh, refreshListMeta, runBusy, validation.invalidFields.length]);

  const commitApply = useCallback(
    async (withRestart: boolean) => {
      if (isManaged || !currentId) return;
      await runBusy(async () => {
        if (dirty) {
          const normalized = normalizeBagForWrite(draftBag);
          const writeRes = await setup3pBridge.writeConfig(currentId, normalized);
          if (!writeRes.ok) {
            setBannerError(writeRes.error ?? "Failed to save configuration");
            return;
          }
          setSavedBag(normalized);
          setDraftBag(normalized);
        }
        if (!(await setup3pBridge.setAppliedConfig(currentId))) {
          setBannerError(isZh ? "应用配置失败" : "Failed to apply configuration");
          return;
        }
        setAppliedId(currentId);
        setApplyModalOpen(false);
        await refreshListMeta();
        if (withRestart) await setup3pBridge.relaunchApp();
      });
    },
    [currentId, dirty, draftBag, isManaged, isZh, refreshListMeta, runBusy],
  );

  const onPromptConfirm = useCallback(
    async (kind: ConfigPromptKind, name: string) => {
      setPromptState(null);
      await runBusy(async () => {
        if (kind === "rename" && currentId) {
          const renamed = await setup3pBridge.renameConfig(currentId, name);
          if (!renamed) {
            setBannerError(isZh ? "重命名配置失败。" : "Failed to rename configuration.");
            return;
          }
          setEntries((prev) => prev.map((item) => (item.id === currentId ? { ...item, name: renamed.name || name } : item)));
        } else if (kind === "duplicate" && currentId) {
          const created = await setup3pBridge.duplicateConfig(currentId, name);
          if (!created?.id) {
            setBannerError(isZh ? "复制配置失败。" : "Failed to duplicate configuration.");
            return;
          }
          await refreshListMeta();
          applyLoadedConfig(created.id, await readConfigOrThrow(created.id));
        } else if (kind === "new") {
          const created = await setup3pBridge.createConfig(name);
          await refreshListMeta();
          applyLoadedConfig(created.id, await readConfigOrThrow(created.id));
        }
      });
    },
    [applyLoadedConfig, currentId, isZh, readConfigOrThrow, refreshListMeta, runBusy],
  );

  const onDeleteCurrent = useCallback(async () => {
    if (!currentId || isDotClaudeMode || entries.length <= 1) return;
    await runBusy(async () => {
      const nextList = await setup3pBridge.deleteConfig(currentId);
      setEntries(nextList.entries);
      setAppliedId(nextList.appliedId);
      const nextId = nextList.appliedId || nextList.entries[0]?.id || "";
      applyLoadedConfig(nextId, nextId ? await readConfigOrThrow(nextId) : {});
    });
  }, [applyLoadedConfig, currentId, entries.length, isDotClaudeMode, readConfigOrThrow, runBusy]);

  const onImportFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      if (isDotClaudeMode) {
        setBannerError(
          isZh
            ? "无法导入：~/.claude/settings.json 是实时 CLI 配置文件，不支持导入覆盖。"
            : "Cannot import: ~/.claude/settings.json is live CLI configuration and cannot be overwritten.",
        );
        return;
      }
      await runBusy(async () => {
        const parsed = await parseImportedSetupFile(file, isZh);
        if (!parsed.ok) {
          setBannerError(parsed.error);
          return;
        }
        const created = await setup3pBridge.createConfig(parsed.baseName);
        const writeRes = await setup3pBridge.writeConfig(created.id, parsed.bag);
        if (!writeRes.ok) {
          await setup3pBridge.deleteConfig(created.id).catch(() => {});
          setBannerError(writeRes.error ?? "Failed to write imported configuration");
          return;
        }
        await refreshListMeta();
        applyLoadedConfig(created.id, parsed.bag);
      });
    },
    [applyLoadedConfig, isDotClaudeMode, isZh, refreshListMeta, runBusy],
  );

  const onCopyRedactedJson = useCallback(async () => {
    try {
      const redacted = redactSensitiveBag(normalizeBagForWrite(draftBag));
      await navigator.clipboard.writeText(`${JSON.stringify(redacted, null, 2)}\n`);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setBannerError(isZh ? "无法复制到剪贴板。" : "Couldn’t copy to the clipboard.");
    }
  }, [draftBag, isZh]);

  const onDownloadJson = useCallback(() => {
    triggerBrowserDownload(`${sanitizeFilename(currentName)}.json`, `${JSON.stringify(normalizeBagForWrite(draftBag), null, 2)}\n`, "application/json");
  }, [currentName, draftBag]);

  const onDownloadFirewallTxt = useCallback((overrideContent?: string) => {
    const content = overrideContent ?? formatFirewallAllowlistTxt(extractFirewallHostGroups(draftBag));
    triggerBrowserDownload(`${sanitizeFilename(currentName)}-firewall.txt`, content, "text/plain;charset=utf-8");
  }, [currentName, draftBag]);

  const onExportProfile = useCallback(async (format: "mobileconfig" | "reg") => {
    if (!currentId) return;
    try {
      const res = await setup3pBridge.exportConfig(currentId, format);
      if (!res.ok && res.error) setBannerError(res.error);
    } catch (error) {
      setBannerError(error instanceof Error ? error.message : isZh ? "导出配置文件失败。" : "Couldn’t export the configuration profile.");
    }
  }, [currentId, isZh]);

  const isSearching = searchQuery.trim().length > 0;
  const searchMatches = useMemo(() => (isSearching ? filterFieldsByQuery(searchQuery, draftBag) : []), [draftBag, isSearching, searchQuery]);
  const missingByCategory = useMemo(() => countByCategory(validation.missingRequired), [validation.missingRequired]);
  const invalidByCategory = useMemo(() => countByCategory(validation.invalidFields), [validation.invalidFields]);

  const firstInvalid = validation.invalidFields[0];
  const firstMissing = validation.missingRequired[0];
  const firstMissingCatCount = firstMissing ? validation.missingRequired.filter((i) => i.category === firstMissing.category).length : 0;
  const canApply = !isManaged && validation.isValid && !busy && (dirty || (currentId !== "" && currentId !== appliedId));
  const canSave = !isManaged && dirty && validation.invalidFields.length === 0 && !busy;

  if (loading) return <SetupStatusShell mode="loading" isZh={isZh} />;
  if (loadFailed) return <SetupStatusShell mode="error" error={bannerError} isZh={isZh} onRetry={() => void loadAll()} />;

  return (
    <div className="draggable-none flex h-screen flex-col bg-surface-1" data-testid="setup-desktop-3p-root">
      <input ref={importInputRef} type="file" accept=".json,application/json" className="hidden" onChange={(event) => void onImportFileChange(event)} />

      <header className="flex h-[50px] shrink-0 items-center gap-3 border-b px-4">
        <div className="text-sm font-semibold text-primary">{isZh ? "配置第三方推理" : "Configure third-party inference"}</div>
        <div className="flex-1" />
        <SetupConfigSelector
          entries={entries}
          currentId={currentId}
          appliedId={appliedId}
          isManaged={isManaged}
          isDotClaudeMode={isDotClaudeMode}
          platform={platform}
          isZh={isZh}
          onSwitchTo={requestSwitchTo}
          onPrompt={requestPrompt}
          onImport={requestImport}
          onReveal={() => { if (currentId) void setup3pBridge.revealConfig(currentId); }}
          onDelete={() => void onDeleteCurrent()}
        />
        <SetupExportMenu
          sensitive={sensitive}
          isManaged={isManaged}
          currentId={currentId}
          copiedJson={copiedJson}
          isZh={isZh}
          onCopyRedactedJson={() => void onCopyRedactedJson()}
          onDownloadJson={onDownloadJson}
          onDownloadFirewallTxt={() => onDownloadFirewallTxt()}
          onExportProfile={(fmt) => void onExportProfile(fmt)}
        />
      </header>

      <div className="flex min-h-0 flex-1">
        <SetupSidebarNav
          searchQuery={searchQuery}
          activeCategory={activeCategory}
          isSearching={isSearching}
          isManaged={isManaged}
          bootstrapConfigured={bootstrapConfigured}
          bootstrapState={effectiveBootstrapState}
          missingByCategory={missingByCategory}
          invalidByCategory={invalidByCategory}
          isZh={isZh}
          onSearchChange={setSearchQuery}
          onSelectCategory={(id) => { setActiveCategory(id); setSearchQuery(""); }}
        />

        <main className="flex-1 overflow-auto px-7 py-6">
          <div className="max-w-[720px]">
            {bannerError ? (
              <div className="mb-4 rounded-lg border border-danger-200 bg-danger-100/10 px-3 py-2 text-xs text-danger">{bannerError}</div>
            ) : null}

            {isSearching ? (
              <SetupSearchResults searchQuery={searchQuery} matches={searchMatches} isZh={isZh} onSelectCategory={(id) => { setActiveCategory(id); setSearchQuery(""); }} />
            ) : (
              <div>
                <SetupCategoryHeader categoryId={activeCategory} meta={SETUP_CATEGORY_MAP[activeCategory]} isManaged={isManaged} bootstrapConfigured={bootstrapConfigured} isZh={isZh} />
                {activeCategory === "connection" && <SetupConnectionSection bag={draftBag} errors={validation.errors} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} />}
                {activeCategory === "connectors" && <SetupConnectorsSection bag={draftBag} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} />}
                {activeCategory === "plugins" && <SetupPluginsSection bag={draftBag} platform={platform} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} />}
                {activeCategory === "sandbox" && <SetupSandboxSection bag={draftBag} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} />}
                {activeCategory === "egress" && <SetupFirewallSection bag={draftBag} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} onDownloadTxt={onDownloadFirewallTxt} />}
                {activeCategory === "limits" && <SetupLimitsSection bag={draftBag} errors={validation.errors} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} />}
                {activeCategory === "telemetry" && <SetupTelemetrySection bag={draftBag} errors={validation.errors} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} />}
                {activeCategory === "appearance" && <SetupAppearanceSection bag={draftBag} readOnly={isManaged} lockedKeys={lockedKeys} isZh={isZh} onPatch={patchDraft} />}
                {activeCategory === "source" && (
                  <SetupRemoteSourceSection
                    bag={draftBag}
                    errors={validation.errors}
                    bootstrapState={effectiveBootstrapState}
                    readOnly={isManaged}
                    disableRestart={!validation.isValid || busy}
                    isZh={isZh}
                    onPatch={patchDraft}
                    onRestartNow={() => void commitApply(true)}
                    onBootstrapStateUpdate={setBootstrapState}
                  />
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      <SetupFooterBar
        isManaged={isManaged}
        dirty={dirty}
        busy={busy}
        canSave={canSave}
        canApply={canApply}
        firstInvalid={firstInvalid}
        firstMissing={firstMissing}
        firstMissingCatCount={firstMissingCatCount}
        isZh={isZh}
        onJumpCategory={(id) => { setSearchQuery(""); setActiveCategory(id); }}
        onDiscard={() => { setDraftBag(savedBag); setBannerError(null); }}
        onSave={() => void onSaveChanges()}
        onOpenApply={() => setApplyModalOpen(true)}
      />

      <ApplyChangesModal isOpen={applyModalOpen} dirty={dirty} busy={busy} isZh={isZh} onClose={() => setApplyModalOpen(false)} onCommit={(withRestart) => void commitApply(withRestart)} />
      <DiscardChangesModal action={pendingDiscard} isZh={isZh} onCancel={() => setPendingDiscard(null)} onConfirmDiscard={onConfirmDiscard} />
      <ConfigNamePromptDialog prompt={promptState} isZh={isZh} onConfirm={(kind, name) => void onPromptConfirm(kind, name)} onCancel={() => setPromptState(null)} />
    </div>
  );
}
