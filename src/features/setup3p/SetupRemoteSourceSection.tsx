import { useCallback, useState } from "react";
import { OfficialSwitch } from "../shared/OfficialSwitch";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import { isMdmBootstrapOrigin, setup3pBridge, type BootstrapState } from "./setup3pBridge";
import {
  getBootstrapOidc,
  parseBootstrapOidcRecord,
  type SetupBag,
  type SetupBootstrapOidc,
} from "./setup3pSchema";
import { SetupCard, SetupFieldRow, bagString } from "./SetupFieldPrimitives";

type SetupRemoteSourceSectionProps = {
  bag: SetupBag;
  errors: Record<string, string>;
  bootstrapState: BootstrapState | null;
  readOnly: boolean;
  disableRestart: boolean;
  isZh: boolean;
  onPatch: (patch: Partial<SetupBag>) => void;
  onRestartNow: () => void;
  onBootstrapStateUpdate?: (state: BootstrapState) => void;
};

function formatLastSync(ts: number | undefined, isZh: boolean): string {
  if (!ts) return isZh ? "从未" : "never";
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 45) return isZh ? "刚刚" : "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return isZh ? `${min} 分钟前` : `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return isZh ? `${hr} 小时前` : `${hr}h ago`;
  return isZh ? `${Math.round(hr / 24)} 天前` : `${Math.round(hr / 24)}d ago`;
}

function statusMeta(state: BootstrapState | null, isZh: boolean): {
  dotClass: string;
  label: string;
  summary: string;
} {
  if (!state || !state.configured || state.health === "never") {
    return {
      dotClass: "bg-text-400",
      label: isZh ? "尚未同步" : "Not synced yet",
      summary: isZh
        ? "重启应用以从此 URL 拉取远程配置。"
        : "Restart to fetch the config from this URL.",
    };
  }
  switch (state.health) {
    case "ok":
      return {
        dotClass: "bg-fill-success",
        label: isZh ? "已同步" : "Synced",
        summary: isZh
          ? "由该 URL 提供的配置项在下方为只读状态。"
          : "Settings covered by the URL are read-only below.",
      };
    case "stale":
    case "degraded":
      return {
        dotClass: "bg-fill-brand",
        label: isZh ? "上次同步失败" : "Last sync failed",
        summary: isZh
          ? "当前正在使用缓存配置，下次同步成功后新变更才会生效。"
          : "Claude is using the cached response. Newer changes at the URL won’t apply until a successful sync.",
      };
    case "auth":
      return state.httpStatus === 401
        ? {
            dotClass: "bg-fill-brand",
            label: isZh ? "会话已过期" : "Session expired",
            summary: isZh
              ? "请重新登录以获取此配置。"
              : "Sign in again to fetch this configuration.",
          }
        : state.httpStatus && state.httpStatus !== 401
          ? {
              dotClass: "bg-fill-danger",
              label: isZh ? `已拒绝 (${state.httpStatus})` : `Denied (${state.httpStatus})`,
              summary: isZh
                ? "端点拒绝了请求，请检查证书信任、IP 白名单或认证头。"
                : "The endpoint rejected the request. Check cert trust, IP allowlist, or auth headers.",
            }
          : {
              dotClass: "bg-fill-brand",
              label: isZh ? "需要登录" : "Sign-in required",
              summary: isZh
                ? "请登录以拉取此远程配置。"
                : "Sign in to fetch this configuration.",
            };
    case "http":
      return {
        dotClass: "bg-fill-danger",
        label: `HTTP ${state.httpStatus ?? "error"}`,
        summary: isZh ? "远程端点返回了错误状态码。" : "The endpoint returned an error.",
      };
    case "parse":
      return {
        dotClass: "bg-fill-danger",
        label: isZh ? "响应格式无效" : "Invalid response",
        summary: isZh
          ? "端点返回了 200，但响应体不是有效的配置文档。"
          : "The URL returned 200 but the body isn’t a valid config document.",
      };
    case "unreachable":
      return {
        dotClass: "bg-fill-danger",
        label: isZh ? "无法访问" : "Unreachable",
        summary: isZh
          ? "没有可用的缓存响应，Claude 正使用本地配置运行。"
          : "No cached response available. Claude is running with local values instead.",
      };
    case "pending":
      return {
        dotClass: "bg-text-400 animate-pulse",
        label: isZh ? "正在同步…" : "Syncing…",
        summary: isZh ? "正在从此 URL 拉取配置。" : "Fetching config from this URL.",
      };
    default:
      return {
        dotClass: "bg-text-400",
        label: state.health,
        summary: state.detail ?? "",
      };
  }
}

/**
 * Mirrors official 2.31226.1 `dn`/`mn` Remote Configuration (source) section.
 */
export function SetupRemoteSourceSection({
  bag,
  errors,
  bootstrapState,
  readOnly,
  disableRestart,
  isZh,
  onPatch,
  onRestartNow,
  onBootstrapStateUpdate,
}: SetupRemoteSourceSectionProps) {
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signedInPendingRestart, setSignedInPendingRestart] = useState(false);
  const [showOverrides, setShowOverrides] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const bootstrapEnabled = bag.bootstrapEnabled !== false;
  const urlValue = bagString(bag, "bootstrapUrl") || bootstrapState?.url || "";
  const urlManaged = isMdmBootstrapOrigin(bootstrapState?.origin);
  const urlLocked = readOnly || urlManaged;
  const meta = statusMeta(bootstrapState, isZh);
  const suppliedKeys = bootstrapState?.suppliedKeys ?? [];
  const pendingCode = bootstrapState?.pendingUserCode ?? null;
  const oidc = getBootstrapOidc(bag);

  const patchOidc = useCallback(
    (patch: Partial<SetupBootstrapOidc>) => {
      const parsed = parseBootstrapOidcRecord(bag.bootstrapOidc);
      const current: SetupBootstrapOidc = parsed ? { ...(parsed as SetupBootstrapOidc) } : {};
      const next: SetupBootstrapOidc = { ...current, ...patch };
      const hasAny =
        Boolean(typeof next.issuer === "string" && next.issuer.trim()) ||
        Boolean(typeof next.clientId === "string" && next.clientId.trim()) ||
        Boolean(
          Array.isArray(next.scopes)
            ? next.scopes.length > 0
            : typeof next.scopes === "string" && next.scopes.trim(),
        ) ||
        Boolean(typeof next.audience === "string" && next.audience.trim());
      onPatch({ bootstrapOidc: hasAny ? next : undefined });
    },
    [bag.bootstrapOidc, onPatch],
  );

  const onSignIn = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await setup3pBridge.triggerBootstrapAuth({
        url: bagString(bag, "bootstrapUrl") || undefined,
        issuer: oidc.issuer.trim() || undefined,
        clientId: oidc.clientId.trim() || undefined,
        scopes: oidc.scopes.trim() || undefined,
        audience: oidc.audience.trim() || undefined,
      });
      if (result.state) {
        onBootstrapStateUpdate?.(result.state);
      }
      if (result.ok) {
        setSignedInPendingRestart(true);
      } else {
        setAuthError(
          result.error ?? (isZh ? "发生未知错误" : "An unknown error occurred"),
        );
      }
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : isZh
            ? "发生未知错误"
            : "An unknown error occurred",
      );
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, bag, isZh, oidc.audience, oidc.clientId, oidc.issuer, oidc.scopes, onBootstrapStateUpdate]);

  return (
    <div className="flex flex-col gap-4">
      <SetupCard title={isZh ? "Bootstrap URL" : "Bootstrap URL"}>
        <div className="flex flex-col divide-y divide-border-200">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div>
              <div className="text-xs font-medium text-primary">
                {isZh ? "启用远程 Bootstrap 同步" : "Enable remote bootstrap"}
              </div>
              <div className="text-[11px] text-muted">
                {isZh
                  ? "启动时自动拉取并应用远程托管配置。"
                  : "Fetch and apply the managed configuration document at launch."}
              </div>
            </div>
            <OfficialSwitch
              disabled={urlLocked}
              checked={bootstrapEnabled}
              onCheckedChange={(checked) => onPatch({ bootstrapEnabled: checked })}
              aria-label={isZh ? "启用远程 Bootstrap 同步" : "Enable remote bootstrap"}
            />
          </div>

          <SetupFieldRow
            label="Bootstrap URL"
            error={errors.bootstrapUrl}
            lockedReason={
              urlManaged
                ? isZh
                  ? "由 MDM 配置文件锁定"
                  : "Set by MDM profile"
                : undefined
            }
          >
            <OfficialTextInput
              size="sm"
              disabled={urlLocked}
              error={Boolean(errors.bootstrapUrl)}
              value={urlValue}
              onValueChange={(val) => onPatch({ bootstrapUrl: val })}
              placeholder="https://config.example.com/claude-desktop.json"
            />
          </SetupFieldRow>
        </div>

        {/* Sync status bar */}
        {bootstrapEnabled && urlValue ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-border-300 pt-2.5">
            {signedInPendingRestart ? (
              <button
                type="button"
                disabled={disableRestart}
                onClick={onRestartNow}
                className={officialButtonClass({ variant: "primary", size: "sm" })}
              >
                {isZh ? "立即重启" : "Restart now"}
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignIn()}
                className={officialButtonClass({ variant: "secondary", size: "sm" })}
              >
                {authBusy ? (isZh ? "登录中…" : "Signing in…") : isZh ? "登录" : "Sign in"}
              </button>
            )}
            <button
              type="button"
              disabled={disableRestart}
              onClick={onRestartNow}
              className={officialButtonClass({ variant: "secondary", size: "sm" })}
            >
              {isZh ? "立即重启" : "Restart now"}
            </button>
            <div className="min-w-0 flex-1 truncate text-[11px] text-muted">
              {isZh ? "上次同步：" : "Last synced"}{" "}
              <span
                className={
                  bootstrapState?.health === "ok"
                    ? "font-medium text-success"
                    : "font-medium text-primary"
                }
              >
                {formatLastSync(bootstrapState?.lastSyncAt, isZh)}
              </span>
            </div>
          </div>
        ) : null}
      </SetupCard>

      {/* Live status detail banner */}
      {bootstrapEnabled && bootstrapState?.configured ? (
        <div className="rounded-xl border border-border-300/60 bg-surface-3 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <span aria-hidden className={`inline-block size-2 rounded-full ${meta.dotClass}`} />
            <span className="font-medium text-primary">
              {signedInPendingRestart ? (isZh ? "已登录" : "Signed in") : meta.label}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-normal text-muted">
            {signedInPendingRestart
              ? isZh
                ? "重启以应用此配置。"
                : "Restart to apply this configuration."
              : meta.summary}
          </p>
          {bootstrapState.detail ? (
            <p className="mt-1 font-mono text-[11px] text-secondary">{bootstrapState.detail}</p>
          ) : null}
        </div>
      ) : !bootstrapEnabled && urlValue ? (
        <p className="text-xs text-muted">
          {isZh
            ? "当前未启用 — 打开上方开关以拉取并应用此 URL。"
            : "Not in use — toggle on to fetch and apply this URL."}
        </p>
      ) : null}

      {authError ? (
        <p className="text-xs text-danger">
          {isZh ? "登录失败：" : "Sign-in failed:"} {authError}
        </p>
      ) : null}

      {pendingCode ? (
        <div className="flex flex-col items-start gap-2 rounded-xl border border-border-300 bg-bg-000 p-4 text-xs">
          <p className="text-secondary">
            {isZh
              ? "请在浏览器中输入以下验证码完成登录："
              : "To finish signing in, enter this code in your browser:"}
          </p>
          <div className="flex items-center gap-2">
            <code className="rounded-lg border-0.5 bg-surface-3 px-3 py-1.5 font-mono text-lg tracking-[0.3em] text-primary">
              {pendingCode}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(pendingCode)
                  .then(() => {
                    setCopiedCode(true);
                    window.setTimeout(() => setCopiedCode(false), 1500);
                  })
                  .catch(() => {});
              }}
              className={officialButtonClass({ variant: "secondary", size: "sm" })}
            >
              {copiedCode ? (isZh ? "已复制" : "Copied") : isZh ? "复制" : "Copy"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Overridden keys summary */}
      {suppliedKeys.length > 0 ? (
        <SetupCard
          title={isZh ? "远程 URL 覆盖的设置" : "What this URL is overriding"}
          action={
            <button
              type="button"
              onClick={() => setShowOverrides((prev) => !prev)}
              className="text-xs text-secondary hover:text-primary"
            >
              {showOverrides
                ? isZh
                  ? "隐藏详情"
                  : "Hide details"
                : isZh
                  ? `显示详情 (${suppliedKeys.length})`
                  : `Show details (${suppliedKeys.length})`}
            </button>
          }
        >
          {showOverrides ? (
            <div className="flex flex-wrap gap-1.5">
              {suppliedKeys.map((key) => (
                <code
                  key={key}
                  className="rounded-md bg-alpha-1 px-2 py-0.5 font-mono text-[11px] text-primary"
                >
                  {key}
                </code>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">
              {isZh
                ? `此 URL 当前锁定了 ${suppliedKeys.length} 项配置。`
                : `${suppliedKeys.length} setting(s) governed by this bootstrap URL.`}
            </p>
          )}
        </SetupCard>
      ) : null}

      {/* OIDC authentication fields (nested bootstrapOidc object) */}
      <SetupCard
        title={isZh ? "OIDC 认证（可选）" : "OIDC authentication (optional)"}
        description={
          isZh
            ? "当 Bootstrap 端点需要企业 OIDC 登录时配置以下字段。"
            : "Configure OIDC settings if your bootstrap server requires enterprise authentication."
        }
      >
        <div className="flex flex-col divide-y divide-border-200">
          <SetupFieldRow
            label={isZh ? "OIDC Issuer URL" : "OIDC Issuer URL"}
            error={errors["bootstrapOidc.issuer"]}
          >
            <OfficialTextInput
              size="sm"
              disabled={readOnly}
              error={Boolean(errors["bootstrapOidc.issuer"])}
              value={oidc.issuer}
              onValueChange={(val) => patchOidc({ issuer: val })}
              placeholder="https://login.example.com"
            />
          </SetupFieldRow>
          <div className="grid grid-cols-1 gap-3 py-2 sm:grid-cols-2">
            <SetupFieldRow label={isZh ? "OIDC 客户端 ID" : "OIDC Client ID"}>
              <OfficialTextInput
                size="sm"
                disabled={readOnly}
                value={oidc.clientId}
                onValueChange={(val) => patchOidc({ clientId: val })}
                placeholder="claude-desktop-client"
              />
            </SetupFieldRow>
            <SetupFieldRow label="OIDC Scopes">
              <OfficialTextInput
                size="sm"
                disabled={readOnly}
                value={oidc.scopes}
                onValueChange={(val) => patchOidc({ scopes: val })}
                placeholder="openid profile email"
              />
            </SetupFieldRow>
          </div>
          <SetupFieldRow label="OIDC Audience">
            <OfficialTextInput
              size="sm"
              disabled={readOnly}
              value={oidc.audience}
              onValueChange={(val) => patchOidc({ audience: val })}
              placeholder="https://config.example.com"
            />
          </SetupFieldRow>
        </div>
      </SetupCard>
    </div>
  );
}
