import { useState } from "react";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import { setup3pBridge, type McpProbeResult } from "./setup3pBridge";
import type { SetupBag, SetupMcpServerConfig } from "./setup3pSchema";
import { SetupCard } from "./SetupFieldPrimitives";

type SetupConnectorsSectionProps = {
  bag: SetupBag;
  readOnly: boolean;
  lockedKeys: Set<string>;
  isZh: boolean;
  onPatch: (patch: Partial<SetupBag>) => void;
};

export function SetupConnectorsSection({
  bag,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
}: SetupConnectorsSectionProps) {
  const [newMcpName, setNewMcpName] = useState("");
  const [newMcpUrl, setNewMcpUrl] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [probeMap, setProbeMap] = useState<Record<string, McpProbeResult>>({});
  const [probingNames, setProbingNames] = useState<Set<string>>(() => new Set());
  const [forgettingNames, setForgettingNames] = useState<Set<string>>(() => new Set());
  const [noticeMap, setNoticeMap] = useState<Record<string, string>>({});

  const servers: SetupMcpServerConfig[] = Array.isArray(bag.managedMcpServers)
    ? bag.managedMcpServers
    : [];
  const locked = readOnly || lockedKeys.has("managedMcpServers");

  const addServer = () => {
    const name = newMcpName.trim();
    const url = newMcpUrl.trim();
    if (!name || !url) return;
    const duplicate = servers.some(
      (existing) => existing.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      setAddError(
        isZh
          ? `已存在名为“${name}”的 MCP 服务器，请使用唯一名称。`
          : `An MCP server named “${name}” already exists. Choose a unique name.`,
      );
      return;
    }
    setAddError(null);
    onPatch({
      managedMcpServers: [...servers, { name, url, transport: "http" }],
    });
    setNewMcpName("");
    setNewMcpUrl("");
  };

  const removeServer = (name: string) => {
    const next = servers.filter((s) => s.name !== name);
    onPatch({ managedMcpServers: next.length > 0 ? next : undefined });
  };

  const onProbe = async (server: SetupMcpServerConfig, authorize: boolean) => {
    setProbingNames((prev) => {
      const next = new Set(prev);
      next.add(server.name);
      return next;
    });
    setNoticeMap((prev) => {
      const next = { ...prev };
      delete next[server.name];
      return next;
    });
    try {
      const res = authorize
        ? await setup3pBridge.authorizeAndProbeMcpServer(server)
        : await setup3pBridge.probeMcpServer(server);
      setProbeMap((prev) => ({ ...prev, [server.name]: res }));
    } catch (error) {
      setProbeMap((prev) => ({
        ...prev,
        [server.name]: {
          kind: "err",
          title: isZh ? "探测失败" : "Probe failed",
          message: error instanceof Error ? error.message : String(error),
        },
      }));
    } finally {
      setProbingNames((prev) => {
        if (!prev.has(server.name)) return prev;
        const next = new Set(prev);
        next.delete(server.name);
        return next;
      });
    }
  };

  const onForgetOAuth = async (serverName: string) => {
    setForgettingNames((prev) => {
      const next = new Set(prev);
      next.add(serverName);
      return next;
    });
    try {
      await setup3pBridge.forgetMcpOAuth(serverName);
      setProbeMap((prev) => {
        const next = { ...prev };
        delete next[serverName];
        return next;
      });
      setNoticeMap((prev) => ({
        ...prev,
        [serverName]: isZh ? "已清除该服务器的 OAuth 凭据。" : "Cleared stored OAuth credentials.",
      }));
    } catch (error) {
      setProbeMap((prev) => ({
        ...prev,
        [serverName]: {
          kind: "err",
          title: isZh ? "清除凭据失败" : "Failed to forget OAuth",
          message: error instanceof Error ? error.message : String(error),
        },
      }));
    } finally {
      setForgettingNames((prev) => {
        if (!prev.has(serverName)) return prev;
        const next = new Set(prev);
        next.delete(serverName);
        return next;
      });
    }
  };

  return (
    <SetupCard
      title={isZh ? "托管 MCP 服务器" : "Managed MCP servers"}
      description={
        isZh
          ? "预置所有会话可用的远程 MCP 服务器并验证连通性。"
          : "Pre-configure remote MCP servers available across sessions and test connectivity."
      }
    >
      <div className="flex flex-col gap-3">
        {servers.length === 0 ? (
          <p className="text-xs text-muted">
            {isZh ? "尚未配置托管 MCP 服务器。" : "No managed MCP servers configured."}
          </p>
        ) : (
          servers.map((server) => {
            const probe = probeMap[server.name];
            const notice = noticeMap[server.name];
            const isProbing = probingNames.has(server.name);
            const isForgetting = forgettingNames.has(server.name);

            return (
              <div
                key={server.name}
                className="flex flex-col gap-2 rounded-lg border border-border-300/60 bg-bg-000 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-primary">{server.name}</div>
                    {server.url ? (
                      <div className="truncate font-mono text-[11px] text-muted">
                        {server.url}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isProbing}
                      onClick={() => void onProbe(server, false)}
                      className={officialButtonClass({ variant: "secondary", size: "sm" })}
                    >
                      {isProbing
                        ? isZh
                          ? "检测中…"
                          : "Testing…"
                        : isZh
                          ? "测试"
                          : "Test"}
                    </button>
                    {probe?.kind === "auth" ? (
                      <button
                        type="button"
                        disabled={isProbing}
                        onClick={() => void onProbe(server, true)}
                        className={officialButtonClass({ variant: "primary", size: "sm" })}
                      >
                        {isZh ? "授权" : "Authorize"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={isForgetting || isProbing}
                      onClick={() => void onForgetOAuth(server.name)}
                      className={officialButtonClass({ variant: "secondary", size: "sm" })}
                    >
                      {isForgetting
                        ? isZh
                          ? "清除中…"
                          : "Clearing…"
                        : isZh
                          ? "忘记 OAuth"
                          : "Forget OAuth"}
                    </button>
                    {!locked ? (
                      <button
                        type="button"
                        onClick={() => removeServer(server.name)}
                        className="px-1 text-[11px] text-danger hover:underline"
                      >
                        {isZh ? "移除" : "Remove"}
                      </button>
                    ) : null}
                  </div>
                </div>

                {probe?.kind === "ok" ? (
                  <div className="inline-flex w-fit items-center gap-2 rounded-md border border-success-100 bg-success-100/15 px-2.5 py-1 text-[11px] text-success">
                    <span className="font-medium">
                      {isZh
                        ? `连接成功 · ${probe.tools.length} 个工具 · ${probe.latencyMs} ms`
                        : `Connected · ${probe.tools.length} tool${probe.tools.length === 1 ? "" : "s"} · ${probe.latencyMs} ms`}
                    </span>
                  </div>
                ) : null}

                {probe?.kind === "auth" ? (
                  <div className="inline-flex w-fit items-center gap-2 rounded-md border border-accent-brand bg-accent-brand/10 px-2.5 py-1 text-[11px] text-primary">
                    {isZh
                      ? "此服务器需要 OAuth 授权。点击“授权”完成登录并探测。"
                      : "OAuth sign-in required. Click Authorize to authenticate and probe."}
                  </div>
                ) : null}

                {probe?.kind === "err" ? (
                  <div className="rounded-md border border-danger-200 bg-danger-100/10 px-2.5 py-1.5 text-[11px] text-danger">
                    <span className="font-semibold">{probe.title}: </span>
                    <span>{probe.message}</span>
                  </div>
                ) : null}

                {notice ? (
                  <div className="text-[11px] text-muted">{notice}</div>
                ) : null}
              </div>
            );
          })
        )}

        {!locked ? (
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <OfficialTextInput
                size="sm"
                className="w-40"
                error={Boolean(addError)}
                value={newMcpName}
                onValueChange={(val) => {
                  setNewMcpName(val);
                  if (addError) setAddError(null);
                }}
                placeholder={isZh ? "服务器名称" : "Server name"}
              />
              <OfficialTextInput
                size="sm"
                className="min-w-[200px] flex-1"
                value={newMcpUrl}
                onValueChange={setNewMcpUrl}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addServer();
                  }
                }}
                placeholder="https://mcp.example.com/sse"
              />
              <button
                type="button"
                disabled={!newMcpName.trim() || !newMcpUrl.trim()}
                onClick={addServer}
                className={officialButtonClass({ variant: "secondary", size: "sm" })}
              >
                {isZh ? "添加" : "Add"}
              </button>
            </div>
            {addError ? <p className="text-[11px] text-danger">{addError}</p> : null}
          </div>
        ) : null}
      </div>
    </SetupCard>
  );
}
