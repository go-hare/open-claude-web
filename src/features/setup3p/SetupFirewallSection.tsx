import { useCallback, useMemo, useState } from "react";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import { setup3pBridge, type EgressProbeResult } from "./setup3pBridge";
import {
  extractFirewallHostGroups,
  formatFirewallAllowlistTxt,
  type SetupBag,
} from "./setup3pSchema";
import { SetupCard } from "./SetupFieldPrimitives";

type SetupFirewallSectionProps = {
  bag: SetupBag;
  readOnly: boolean;
  lockedKeys: Set<string>;
  isZh: boolean;
  onPatch: (patch: Partial<SetupBag>) => void;
  onDownloadTxt: (content: string) => void;
};

/**
 * Mirrors official 2.31226.1 `Un` Firewall allowlist card + editable coworkEgressAllowedHosts.
 */
export function SetupFirewallSection({
  bag,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
  onDownloadTxt,
}: SetupFirewallSectionProps) {
  const groups = useMemo(() => extractFirewallHostGroups(bag), [bag]);
  const allHosts = useMemo(() => groups.flatMap((g) => g.hosts), [groups]);
  const txtPayload = useMemo(() => formatFirewallAllowlistTxt(groups), [groups]);

  const [probing, setProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [probeResults, setProbeResults] = useState<Map<string, EgressProbeResult> | null>(null);
  const [copied, setCopied] = useState(false);
  const [newHost, setNewHost] = useState("");

  const onTestConnectivity = useCallback(async () => {
    if (probing || allHosts.length === 0) return;
    setProbing(true);
    setProbeError(null);
    try {
      const results = await setup3pBridge.probeEgressHosts(allHosts);
      setProbeResults(new Map(results.map((r) => [r.host, r])));
    } catch (error) {
      setProbeError(
        error instanceof Error
          ? error.message
          : isZh
            ? "连通性测试失败。"
            : "Connectivity test failed.",
      );
    } finally {
      setProbing(false);
    }
  }, [allHosts, isZh, probing]);

  const summary = useMemo(() => {
    if (!probeResults) return null;
    const rows = allHosts
      .map((h) => probeResults.get(h))
      .filter((r): r is EgressProbeResult => Boolean(r));
    return {
      reachable: rows.filter((r) => r.reachable).length,
      total: rows.length,
    };
  }, [allHosts, probeResults]);

  const onCopyHostnames = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(allHosts.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard may be unavailable */
    }
  }, [allHosts]);

  const customHosts = Array.isArray(bag.coworkEgressAllowedHosts)
    ? bag.coworkEgressAllowedHosts
    : [];
  const hostsLocked = readOnly || lockedKeys.has("coworkEgressAllowedHosts");

  const addCustomHost = () => {
    const trimmed = newHost.trim();
    if (!trimmed) return;
    if (customHosts.includes(trimmed)) {
      setNewHost("");
      return;
    }
    onPatch({ coworkEgressAllowedHosts: [...customHosts, trimmed] });
    setNewHost("");
  };

  const removeCustomHost = (host: string) => {
    const next = customHosts.filter((h) => h !== host);
    onPatch({ coworkEgressAllowedHosts: next.length > 0 ? next : undefined });
  };

  return (
    <div className="flex flex-col gap-4">
      <SetupCard
        title={isZh ? "防火墙放行列表" : "Firewall allowlist"}
        action={
          <div className="flex items-center gap-2">
            {summary ? (
              <span className="text-xs text-muted">
                {isZh
                  ? `${summary.reachable} / ${summary.total} 可达`
                  : `${summary.reachable} of ${summary.total} reachable`}
              </span>
            ) : null}
            <button
              type="button"
              disabled={probing || allHosts.length === 0}
              onClick={() => void onTestConnectivity()}
              className={officialButtonClass({ variant: "secondary", size: "sm" })}
            >
              {probing
                ? isZh
                  ? "测试中…"
                  : "Testing…"
                : isZh
                  ? "测试连通性"
                  : "Test connectivity"}
            </button>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={allHosts.length === 0}
            onClick={() => void onCopyHostnames()}
            className={officialButtonClass({ variant: "secondary", size: "sm" })}
          >
            {copied
              ? isZh
                ? "已复制"
                : "Copied"
              : isZh
                ? "复制主机名"
                : "Copy hostnames"}
          </button>
          <button
            type="button"
            disabled={allHosts.length === 0}
            onClick={() => onDownloadTxt(txtPayload)}
            className={officialButtonClass({ variant: "secondary", size: "sm" })}
          >
            {isZh ? "下载 .txt" : "Download .txt"}
          </button>
        </div>

        {probeError ? <p className="mb-2 text-xs text-danger">{probeError}</p> : null}

        {groups.length === 0 ? (
          <p className="text-xs text-muted">
            {isZh
              ? "配置推理端点、代理或远程 Bootstrap URL 后，将自动生成所需放行主机。"
              : "Configure an inference endpoint, proxy, or bootstrap URL to derive required firewall hosts."}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {groups.map((group) => (
              <div key={group.fieldKey}>
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted">
                  {isZh ? group.labelZh : group.label}
                </div>
                {group.unrestricted ? (
                  <p className="mb-1.5 text-xs leading-normal text-muted">
                    {isZh
                      ? "VM 工具出站未受限 — 工具可访问防火墙允许的任意主机。常见主机（非穷举）："
                      : "VM tool egress is unrestricted — tools may reach any host your firewall allows. Common hosts (not exhaustive):"}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-1.5">
                  {group.hosts.map((host) => {
                    const result = probeResults?.get(host);
                    const statusTitle = !result
                      ? undefined
                      : result.reachable
                        ? result.latencyMs !== undefined
                          ? `Reachable (${result.latencyMs} ms)`
                          : "Reachable"
                        : result.error ?? "Unreachable";
                    return (
                      <code
                        key={host}
                        title={statusTitle}
                        className="inline-flex items-center gap-1.5 rounded-md bg-alpha-1 px-2 py-1 font-mono text-[11px] text-primary"
                      >
                        {result ? (
                          <span
                            role="img"
                            aria-label={statusTitle}
                            className={`inline-block size-2 shrink-0 rounded-full ${
                              result.reachable ? "bg-success-000" : "bg-danger-000"
                            }`}
                          />
                        ) : null}
                        <span>{host}</span>
                        {result?.reachable && result.latencyMs !== undefined ? (
                          <span className="text-[10px] text-muted">{result.latencyMs} ms</span>
                        ) : null}
                      </code>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </SetupCard>

      {/* Cowork egress allowed hosts editor */}
      <SetupCard
        title={isZh ? "Cowork 出站放行主机" : "Cowork egress allowed hosts"}
        description={
          isZh
            ? "允许 Cowork 虚拟机出站访问的域名（输入 * 表示不限制）。"
            : "Hostnames allowed for Cowork VM tool egress (enter * for unrestricted)."
        }
      >
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {customHosts.map((host) => (
              <span
                key={host}
                className="inline-flex items-center gap-1.5 rounded-md bg-alpha-1 px-2 py-1 font-mono text-[11px] text-primary"
              >
                <span>{host}</span>
                {!hostsLocked ? (
                  <button
                    type="button"
                    onClick={() => removeCustomHost(host)}
                    aria-label={`Remove ${host}`}
                    className="text-muted hover:text-danger-000"
                  >
                    ×
                  </button>
                ) : null}
              </span>
            ))}
            {customHosts.length === 0 ? (
              <span className="text-xs text-muted">
                {isZh ? "未添加额外出站主机。" : "No additional egress hosts configured."}
              </span>
            ) : null}
          </div>
          {!hostsLocked ? (
            <div className="flex items-center gap-2 pt-1">
              <OfficialTextInput
                size="sm"
                className="flex-1"
                value={newHost}
                onValueChange={setNewHost}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addCustomHost();
                  }
                }}
                placeholder="api.github.com"
              />
              <button
                type="button"
                disabled={!newHost.trim()}
                onClick={addCustomHost}
                className={officialButtonClass({ variant: "secondary", size: "sm" })}
              >
                {isZh ? "添加" : "Add"}
              </button>
            </div>
          ) : null}
        </div>
      </SetupCard>
    </div>
  );
}
