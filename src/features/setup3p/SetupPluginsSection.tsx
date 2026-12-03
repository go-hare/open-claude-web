import { useCallback, useEffect, useMemo, useState } from "react";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import {
  setup3pBridge,
  type OrgPluginScanResult,
  type SetupPlatform,
} from "./setup3pBridge";
import {
  isForbiddenKey,
  readOrgPluginPolicies,
  writeOrgPluginPolicies,
  type OrgPluginToolPermission,
  type SetupBag,
  type SetupOrgPluginPolicyEntry,
} from "./setup3pSchema";
import { SetupCard } from "./SetupFieldPrimitives";

type SetupPluginsSectionProps = {
  bag: SetupBag;
  platform: SetupPlatform;
  readOnly: boolean;
  lockedKeys: Set<string>;
  isZh: boolean;
  onPatch: (patch: Partial<SetupBag>) => void;
};

/**
 * Mirrors official 2.31226.1 `cn` Organization plugins card + per-server tool policy editor.
 */
export function SetupPluginsSection({
  bag,
  platform,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
}: SetupPluginsSectionProps) {
  const defaultMountPath =
    platform === "win32"
      ? "%ProgramFiles%\\Claude\\org-plugins"
      : "/Library/Application Support/Claude/org-plugins";

  const [scanState, setScanState] = useState<
    | { kind: "loading" }
    | { kind: "unsupported" }
    | { kind: "done"; result: OrgPluginScanResult }
  >({ kind: "loading" });
  const [copiedPath, setCopiedPath] = useState(false);
  const [newServerName, setNewServerName] = useState("");
  const [toolDrafts, setToolDrafts] = useState<Record<string, string>>({});

  const refreshScan = useCallback(async () => {
    setScanState({ kind: "loading" });
    try {
      const result = await setup3pBridge.scanOrgPlugins();
      if (!result) {
        setScanState({ kind: "unsupported" });
      } else {
        setScanState({ kind: "done", result });
      }
    } catch {
      setScanState({ kind: "unsupported" });
    }
  }, []);

  useEffect(() => {
    void refreshScan();
  }, [refreshScan]);

  const mountPath =
    scanState.kind === "done" && scanState.result.sourcePath
      ? scanState.result.sourcePath
      : defaultMountPath;

  const policyEntries = useMemo(
    () => readOrgPluginPolicies(bag.orgPluginSettings),
    [bag.orgPluginSettings],
  );
  const policyByServer = useMemo(
    () => new Map(policyEntries.map((entry) => [entry.serverName, entry])),
    [policyEntries],
  );
  const policyLocked = readOnly || lockedKeys.has("orgPluginSettings");

  const commitPolicies = useCallback(
    (nextEntries: SetupOrgPluginPolicyEntry[]) => {
      const hasAskRule = nextEntries.some((entry) =>
        entry.tools.some((tool) => tool.permission === "ask"),
      );
      const preferArray =
        bag.orgPluginSettings === undefined ||
        Array.isArray(bag.orgPluginSettings) ||
        hasAskRule;
      onPatch({
        orgPluginSettings: writeOrgPluginPolicies(nextEntries, preferArray),
      });
    },
    [bag.orgPluginSettings, onPatch],
  );

  const addServerPolicy = () => {
    const name = newServerName.trim();
    if (!name || isForbiddenKey(name) || policyByServer.has(name)) return;
    commitPolicies([...policyEntries, { serverName: name, tools: [] }]);
    setNewServerName("");
  };

  const removeServerPolicy = (serverName: string) => {
    commitPolicies(policyEntries.filter((entry) => entry.serverName !== serverName));
  };

  const addToolToServer = (serverName: string, permission: OrgPluginToolPermission) => {
    const draftKey = `${serverName}:${permission}`;
    const toolName = (toolDrafts[draftKey] ?? "").trim();
    if (!toolName) return;

    const existingEntry = policyByServer.get(serverName);
    const nextTools = [
      ...(existingEntry?.tools ?? []).filter((t) => t.toolName !== toolName),
      { toolName, permission },
    ];
    const nextEntries = existingEntry
      ? policyEntries.map((entry) =>
          entry.serverName === serverName ? { ...entry, tools: nextTools } : entry,
        )
      : [...policyEntries, { serverName, tools: nextTools }];

    commitPolicies(nextEntries);
    setToolDrafts((prev) => ({ ...prev, [draftKey]: "" }));
  };

  const removeToolFromServer = (serverName: string, toolName: string) => {
    const existingEntry = policyByServer.get(serverName);
    if (!existingEntry) return;
    commitPolicies(
      policyEntries.map((entry) =>
        entry.serverName === serverName
          ? { ...entry, tools: entry.tools.filter((t) => t.toolName !== toolName) }
          : entry,
      ),
    );
  };

  const statusBadge =
    scanState.kind === "loading"
      ? isZh
        ? "扫描中…"
        : "Scanning…"
      : scanState.kind === "unsupported"
        ? isZh
          ? "仅桌面端可用"
          : "Desktop only"
        : scanState.result.dirStatus === "error"
          ? isZh
            ? `读取失败：${scanState.result.dirError ?? ""}`
            : `Read failed: ${scanState.result.dirError ?? ""}`
          : scanState.result.plugins.length === 0
            ? isZh
              ? "未发现组织插件"
              : "No organization plugins found"
            : isZh
              ? `已发现 ${scanState.result.plugins.length} 个插件`
              : `${scanState.result.plugins.length} plugin(s) found`;

  const detectedServerNames = new Set(
    scanState.kind === "done"
      ? scanState.result.plugins.flatMap((p) => p.mcpServers.map((s) => s.name))
      : [],
  );

  const policyServerNames = [
    ...new Set([...detectedServerNames, ...policyEntries.map((entry) => entry.serverName)]),
  ];

  const permissionGroups: ReadonlyArray<{
    permission: OrgPluginToolPermission;
    label: string;
    labelZh: string;
    chipClass: string;
  }> = [
    {
      permission: "allow",
      label: "Allowed tools",
      labelZh: "自动允许工具",
      chipClass: "bg-success-100/15",
    },
    {
      permission: "ask",
      label: "Ask before running",
      labelZh: "运行前询问",
      chipClass: "bg-alpha-1",
    },
    {
      permission: "block",
      label: "Blocked tools",
      labelZh: "禁止工具",
      chipClass: "bg-danger-100/15",
    },
  ];

  return (
    <SetupCard
      title={isZh ? "组织插件" : "Organization plugins"}
      action={
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-alpha-1 px-2 py-0.5 text-[11px] text-secondary">
            {statusBadge}
          </span>
          <button
            type="button"
            disabled={scanState.kind === "loading"}
            onClick={() => void refreshScan()}
            className={officialButtonClass({ variant: "secondary", size: "sm" })}
          >
            {isZh ? "重新扫描" : "Refresh"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border-300/60 bg-bg-000 px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-primary">
            {mountPath}
          </code>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(mountPath)
                .then(() => {
                  setCopiedPath(true);
                  window.setTimeout(() => setCopiedPath(false), 1500);
                })
                .catch(() => {});
            }}
            className="shrink-0 text-xs text-secondary hover:text-primary"
          >
            {copiedPath ? (isZh ? "已复制" : "Copied") : isZh ? "复制" : "Copy"}
          </button>
        </div>

        <p className="text-xs leading-normal text-muted">
          {isZh
            ? "使用设备管理工具将插件包挂载到此只读目录，Cowork 会在启动时自动加载；下方配置的工具策略将保存在当前配置中。"
            : "Mount plugin bundles to this folder using your device-management tool and Cowork will load them at launch. The folder is read-only; tool policies you set below are saved in this configuration."}
        </p>

        {scanState.kind === "done" && scanState.result.plugins.length > 0 ? (
          <div className="flex flex-col gap-2">
            {scanState.result.plugins.map((plugin) => (
              <div
                key={plugin.name}
                className="rounded-lg border border-border-300/60 bg-bg-000 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-primary">{plugin.name}</span>
                  {plugin.version ? (
                    <span className="text-[11px] text-muted">v{plugin.version}</span>
                  ) : null}
                </div>
                {plugin.author ? (
                  <p className="mt-0.5 text-[11px] text-muted">{plugin.author}</p>
                ) : null}
                {plugin.mcpServers.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {plugin.mcpServers.map((s) => (
                      <code
                        key={s.name}
                        className="rounded bg-alpha-1 px-1.5 py-0.5 font-mono text-[10.5px] text-secondary"
                      >
                        {s.name}
                      </code>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {/* Per-server tool policy editor */}
        <div className="mt-1 flex flex-col gap-2.5 border-t border-border-300/40 pt-3">
          <div className="text-xs font-medium text-primary">
            {isZh ? "MCP 服务器工具策略" : "Server tool policies"}
          </div>
          <p className="text-[11px] text-muted">
            {isZh
              ? "未列出的工具由用户自行决定。策略按服务器名称关联，插件更新后仍然生效。"
              : "Unlisted tools stay user-controlled. Policy is keyed by server name and applies even if the plugin is later updated."}
          </p>

          {policyServerNames.map((serverName) => {
            const entry = policyByServer.get(serverName);
            const hasSavedPolicy = Boolean(entry);
            const tools = entry?.tools ?? [];
            const isPending = !detectedServerNames.has(serverName);

            return (
              <div
                key={serverName}
                className="flex flex-col gap-2 rounded-lg border border-border-300/60 bg-bg-000 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <code className="font-mono font-medium text-primary">{serverName}</code>
                    {isPending ? (
                      <span className="rounded bg-alpha-1 px-1.5 py-0.5 text-[10px] text-muted">
                        {isZh ? "待匹配" : "Pending"}
                      </span>
                    ) : null}
                  </div>
                  {!policyLocked && hasSavedPolicy ? (
                    <button
                      type="button"
                      onClick={() => removeServerPolicy(serverName)}
                      className="text-[11px] text-danger hover:underline"
                    >
                      {isZh ? "移除策略" : "Remove policy"}
                    </button>
                  ) : null}
                </div>

                {permissionGroups.map((group) => {
                  const groupTools = tools.filter((t) => t.permission === group.permission);
                  const draftKey = `${serverName}:${group.permission}`;
                  return (
                    <div key={group.permission} className="flex flex-col gap-1">
                      <span className="text-[11px] text-muted">
                        {isZh ? group.labelZh : group.label}
                      </span>
                      {groupTools.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {groupTools.map((tool) => (
                            <span
                              key={tool.toolName}
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-primary ${group.chipClass}`}
                            >
                              {tool.toolName}
                              {!policyLocked ? (
                                <button
                                  type="button"
                                  onClick={() => removeToolFromServer(serverName, tool.toolName)}
                                  className="text-muted hover:text-danger-000"
                                >
                                  ×
                                </button>
                              ) : null}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {!policyLocked ? (
                        <div className="flex gap-1.5">
                          <OfficialTextInput
                            size="sm"
                            className="flex-1"
                            value={toolDrafts[draftKey] ?? ""}
                            onValueChange={(val) =>
                              setToolDrafts((prev) => ({ ...prev, [draftKey]: val }))
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                addToolToServer(serverName, group.permission);
                              }
                            }}
                            placeholder={isZh ? "工具名" : "tool name"}
                          />
                          <button
                            type="button"
                            onClick={() => addToolToServer(serverName, group.permission)}
                            className={officialButtonClass({ variant: "secondary", size: "sm" })}
                          >
                            +
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {!policyLocked ? (
            <div className="flex items-center gap-2 pt-1">
              <OfficialTextInput
                size="sm"
                className="flex-1"
                value={newServerName}
                onValueChange={setNewServerName}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addServerPolicy();
                  }
                }}
                placeholder={isZh ? "服务器名称 (server-name)" : "server-name"}
              />
              <button
                type="button"
                disabled={!newServerName.trim()}
                onClick={addServerPolicy}
                className={officialButtonClass({ variant: "secondary", size: "sm" })}
              >
                {isZh ? "+ 添加服务器策略" : "+ Add server policy"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </SetupCard>
  );
}
