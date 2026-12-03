import { useCallback, useEffect, useState } from "react";
import { OfficialSwitch } from "../shared/OfficialSwitch";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import { setup3pBridge, type CredentialHelperRunResult } from "./setup3pBridge";
import {
  INFERENCE_PROVIDERS,
  INFERENCE_PROVIDER_MAP,
  SETUP_FIELDS,
  isForbiddenKey,
  type InferenceProviderId,
  type SetupBag,
  type SetupInferenceModel,
} from "./setup3pSchema";
import {
  SetupCard,
  SetupFieldRow,
  bagNumberString,
  bagString,
  parseOptionalNumber,
} from "./SetupFieldPrimitives";

export { SetupCard, SetupFieldRow };

type SetupConnectionSectionProps = {
  bag: SetupBag;
  errors: Record<string, string>;
  readOnly: boolean;
  lockedKeys: Set<string>;
  isZh: boolean;
  onPatch: (patch: Partial<SetupBag>) => void;
};

const REQUIRED_KEYS_BY_PROVIDER: Record<InferenceProviderId, ReadonlySet<string>> = {
  gateway: new Set(["inferenceGatewayBaseUrl"]),
  bedrock: new Set(["inferenceBedrockRegion"]),
  mantle: new Set(["inferenceBedrockRegion"]),
  vertex: new Set(["inferenceVertexProjectId", "inferenceVertexRegion"]),
  foundry: new Set(["inferenceFoundryResource"]),
};

const FOLDER_PICKER_KEYS = new Set(["inferenceBedrockAwsDir"]);

export function SetupConnectionSection({
  bag,
  errors,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
}: SetupConnectionSectionProps) {
  const rawProvider = typeof bag.inferenceProvider === "string" ? bag.inferenceProvider : "";
  const activeProvider: InferenceProviderId =
    rawProvider in INFERENCE_PROVIDER_MAP ? (rawProvider as InferenceProviderId) : "gateway";
  const providerMeta = INFERENCE_PROVIDER_MAP[activeProvider];
  const providerLocked = readOnly || lockedKeys.has("inferenceProvider");

  // Auto-select the active provider when editing a fresh empty `{}` config
  const patchProvider = useCallback(
    (patch: Partial<SetupBag>) => {
      if (!rawProvider && !providerLocked) {
        onPatch({ inferenceProvider: activeProvider, ...patch });
      } else {
        onPatch(patch);
      }
    },
    [activeProvider, onPatch, providerLocked, rawProvider],
  );

  const helperPath = bagString(bag, "inferenceCredentialHelper").trim();
  const [helperBusy, setHelperBusy] = useState(false);
  const [helperElapsedMs, setHelperElapsedMs] = useState(0);
  const [helperResult, setHelperResult] = useState<CredentialHelperRunResult | null>(null);

  useEffect(() => {
    if (!helperBusy) return;
    const started = Date.now();
    setHelperElapsedMs(0);
    const id = window.setInterval(() => setHelperElapsedMs(Date.now() - started), 500);
    return () => window.clearInterval(id);
  }, [helperBusy]);

  useEffect(() => {
    setHelperResult(null);
  }, [helperPath]);

  const onRunHelper = useCallback(async () => {
    if (!helperPath || helperBusy) return;
    setHelperBusy(true);
    try {
      setHelperResult(await setup3pBridge.runCredentialHelper(helperPath));
    } catch (error) {
      setHelperResult({
        ok: false,
        state: "failed",
        at: new Date().toISOString(),
        elapsedMs: 0,
        stdoutBytes: 0,
        outputFormat: "unrecognized",
        headerCount: 0,
        reason: "spawn-failed",
        stderrRedacted: "",
        spawnError: error instanceof Error ? error.message : String(error),
        helperPath,
      });
    } finally {
      setHelperBusy(false);
    }
  }, [helperBusy, helperPath]);

  const browsePathFor = useCallback(
    async (key: string, kind: "file" | "folder") => {
      if (readOnly || lockedKeys.has(key)) return;
      const picked = kind === "file" ? await setup3pBridge.pickFile() : await setup3pBridge.pickFolder();
      if (picked) patchProvider({ [key]: picked });
    },
    [lockedKeys, patchProvider, readOnly],
  );

  const headerEntries = Object.entries(bag.inferenceGatewayHeaders ?? {});
  const [newHeaderKey, setNewHeaderKey] = useState("");
  const [newHeaderVal, setNewHeaderVal] = useState("");

  const addHeader = () => {
    const k = newHeaderKey.trim();
    const v = newHeaderVal.trim();
    if (!k || !v || isForbiddenKey(k)) return;
    patchProvider({ inferenceGatewayHeaders: { ...(bag.inferenceGatewayHeaders ?? {}), [k]: v } });
    setNewHeaderKey("");
    setNewHeaderVal("");
  };

  const removeHeader = (keyToRemove: string) => {
    const next = { ...(bag.inferenceGatewayHeaders ?? {}) };
    delete next[keyToRemove];
    patchProvider({ inferenceGatewayHeaders: Object.keys(next).length > 0 ? next : undefined });
  };

  const models: SetupInferenceModel[] = Array.isArray(bag.inferenceModels) ? bag.inferenceModels : [];
  const [newModelName, setNewModelName] = useState("");
  const [newModel1m, setNewModel1m] = useState(false);

  const addModel = () => {
    const name = newModelName.trim();
    if (!name) return;
    onPatch({ inferenceModels: [...models, newModel1m ? { name, supports1m: true } : { name }] });
    setNewModelName("");
    setNewModel1m(false);
  };

  const isFieldLocked = (key: string) => readOnly || lockedKeys.has(key);
  const lockText = (key: string) =>
    lockedKeys.has(key) ? (isZh ? "由 Bootstrap URL 锁定" : "Set by bootstrap URL") : undefined;

  const nonGatewayFields = SETUP_FIELDS.filter(
    (f) => f.category === "connection" && f.group === "credentials" && f.providers?.includes(activeProvider),
  );
  const requiredSet = REQUIRED_KEYS_BY_PROVIDER[activeProvider];

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={isZh ? "推理提供商" : "Inference provider"} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {INFERENCE_PROVIDERS.map((option) => {
          const selected = activeProvider === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={providerLocked}
              onClick={() => onPatch({ inferenceProvider: option.id })}
              className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                selected ? "border-accent-brand bg-alpha-1" : "border-border-300 bg-surface-1 hover:bg-surface-0"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary">{option.label}</span>
                <span aria-hidden className={`inline-block size-3.5 rounded-full border ${selected ? "border-accent-brand bg-accent-brand" : "border-border-300"}`} />
              </div>
              <span className="text-[11px] leading-normal text-muted">
                {isZh ? option.descriptionZh : option.description}
              </span>
            </button>
          );
        })}
      </div>

      <SetupCard
        title={isZh ? `${providerMeta.shortLabel} 凭据` : `${providerMeta.shortLabel} credentials`}
        action={
          helperPath ? (
            <button type="button" disabled={helperBusy} onClick={() => void onRunHelper()} className={officialButtonClass({ variant: "secondary", size: "sm" })}>
              {helperBusy
                ? isZh ? `运行中… ${Math.floor(helperElapsedMs / 1000)} 秒` : `Running… ${Math.floor(helperElapsedMs / 1000)} s`
                : isZh ? "测试脚本" : "Test script"}
            </button>
          ) : null
        }
      >
        <div className="flex flex-col divide-y divide-border-200">
          {activeProvider === "gateway" ? (
            <>
              <SetupFieldRow
                label={isZh ? "网关 Base URL" : "Gateway Base URL"}
                description={isZh ? "Anthropic Messages API 兼容端点的基础 URL。" : "Base URL for your Anthropic-compatible Messages API endpoint."}
                required
                error={errors.inferenceGatewayBaseUrl}
                lockedReason={lockText("inferenceGatewayBaseUrl")}
              >
                <OfficialTextInput
                  size="sm"
                  disabled={isFieldLocked("inferenceGatewayBaseUrl")}
                  error={Boolean(errors.inferenceGatewayBaseUrl)}
                  value={bagString(bag, "inferenceGatewayBaseUrl")}
                  onValueChange={(val) => patchProvider({ inferenceGatewayBaseUrl: val })}
                  placeholder="https://gateway.example.com/anthropic"
                />
              </SetupFieldRow>
              <SetupFieldRow
                label={isZh ? "API 密钥" : "API key"}
                description={isZh ? "静态 API 密钥或 Bearer Token（使用凭据辅助脚本时可留空）。" : "Static API key or bearer token (leave empty when using a credential helper)."}
                error={errors.inferenceGatewayApiKey}
                lockedReason={lockText("inferenceGatewayApiKey")}
              >
                <OfficialTextInput
                  size="sm"
                  type="password"
                  disabled={isFieldLocked("inferenceGatewayApiKey")}
                  value={bagString(bag, "inferenceGatewayApiKey")}
                  onValueChange={(val) => patchProvider({ inferenceGatewayApiKey: val })}
                  placeholder="sk-..."
                />
              </SetupFieldRow>
              <SetupFieldRow label={isZh ? "认证请求头方式" : "Authentication header scheme"} lockedReason={lockText("inferenceGatewayAuthScheme")}>
                <select
                  disabled={isFieldLocked("inferenceGatewayAuthScheme")}
                  value={bagString(bag, "inferenceGatewayAuthScheme") || "bearer"}
                  onChange={(event) => patchProvider({ inferenceGatewayAuthScheme: event.target.value })}
                  className="h-8 rounded-md border border-border-300 bg-bg-000 px-2.5 text-xs text-primary disabled:opacity-50"
                >
                  <option value="bearer">Authorization: Bearer</option>
                  <option value="x-api-key">x-api-key</option>
                </select>
              </SetupFieldRow>
              <SetupFieldRow
                label={isZh ? "自定义请求头" : "Custom headers"}
                description={isZh ? "随每次请求发送的额外 HTTP 头。" : "Additional HTTP headers sent with every gateway request."}
                lockedReason={lockText("inferenceGatewayHeaders")}
              >
                <div className="flex flex-col gap-1.5">
                  {headerEntries.map(([hk, hv]) => (
                    <div key={hk} className="flex items-center gap-2 text-xs">
                      <code className="rounded bg-alpha-1 px-2 py-1 font-mono text-[11px] text-primary">{hk}</code>
                      <span className="text-muted">:</span>
                      <code className="min-w-0 flex-1 truncate rounded bg-alpha-1 px-2 py-1 font-mono text-[11px] text-secondary">{hv}</code>
                      {!isFieldLocked("inferenceGatewayHeaders") ? (
                        <button type="button" onClick={() => removeHeader(hk)} className="text-[11px] text-danger hover:underline">
                          {isZh ? "移除" : "Remove"}
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {!isFieldLocked("inferenceGatewayHeaders") ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <OfficialTextInput size="sm" className="min-w-[140px] flex-1" value={newHeaderKey} onValueChange={setNewHeaderKey} placeholder="Header-Name" />
                      <OfficialTextInput size="sm" className="min-w-[160px] flex-1" value={newHeaderVal} onValueChange={setNewHeaderVal} placeholder="value" />
                      <button type="button" disabled={!newHeaderKey.trim() || !newHeaderVal.trim()} onClick={addHeader} className={officialButtonClass({ variant: "secondary", size: "sm" })}>
                        {isZh ? "添加" : "Add"}
                      </button>
                    </div>
                  ) : null}
                </div>
              </SetupFieldRow>
            </>
          ) : (
            nonGatewayFields.map((field) => {
              const placeholder =
                activeProvider === "mantle" && field.key === "inferenceBedrockBaseUrl"
                  ? "https://bedrock-mantle.us-east-1.api.aws"
                  : field.placeholder;
              const pickerKind = field.kind === "filepath"
                ? (FOLDER_PICKER_KEYS.has(field.key) ? "folder" : "file")
                : null;
              return (
                <SetupFieldRow
                  key={field.key}
                  label={isZh ? field.labelZh : field.label}
                  required={requiredSet.has(field.key)}
                  error={errors[field.key]}
                  lockedReason={lockText(field.key)}
                >
                  {pickerKind ? (
                    <div className="flex gap-1.5">
                      <OfficialTextInput
                        size="sm"
                        className="flex-1"
                        disabled={isFieldLocked(field.key)}
                        error={Boolean(errors[field.key])}
                        value={bagString(bag, field.key)}
                        onValueChange={(val) => patchProvider({ [field.key]: val })}
                        placeholder={placeholder}
                      />
                      <button
                        type="button"
                        disabled={isFieldLocked(field.key)}
                        onClick={() => void browsePathFor(field.key, pickerKind)}
                        className={officialButtonClass({ variant: "secondary", size: "sm" })}
                      >
                        {isZh ? "浏览" : "Browse"}
                      </button>
                    </div>
                  ) : (
                    <OfficialTextInput
                      size="sm"
                      type={field.kind === "secret" ? "password" : "text"}
                      disabled={isFieldLocked(field.key)}
                      error={Boolean(errors[field.key])}
                      value={bagString(bag, field.key)}
                      onValueChange={(val) => patchProvider({ [field.key]: val })}
                      placeholder={placeholder}
                    />
                  )}
                </SetupFieldRow>
              );
            })
          )}

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <SetupFieldRow
                label={isZh ? "凭据辅助脚本（可选）" : "Credential helper script (optional)"}
                description={isZh ? "输出 Token 或 JSON 请求头的可执行脚本绝对路径。" : "Absolute path to a script printing a token or JSON auth headers."}
                lockedReason={lockText("inferenceCredentialHelper")}
              >
                <div className="flex gap-1.5">
                  <OfficialTextInput
                    size="sm"
                    className="flex-1"
                    disabled={isFieldLocked("inferenceCredentialHelper")}
                    value={bagString(bag, "inferenceCredentialHelper")}
                    onValueChange={(val) => patchProvider({ inferenceCredentialHelper: val })}
                    placeholder="/usr/local/bin/claude-cred-helper"
                  />
                  <button type="button" disabled={isFieldLocked("inferenceCredentialHelper")} onClick={() => void browsePathFor("inferenceCredentialHelper", "file")} className={officialButtonClass({ variant: "secondary", size: "sm" })}>
                    {isZh ? "浏览" : "Browse"}
                  </button>
                </div>
              </SetupFieldRow>
            </div>
            <SetupFieldRow label={isZh ? "缓存 TTL（秒）" : "Cache TTL (sec)"} error={errors.inferenceCredentialHelperTtlSec} lockedReason={lockText("inferenceCredentialHelperTtlSec")}>
              <OfficialTextInput
                size="sm"
                type="number"
                disabled={isFieldLocked("inferenceCredentialHelperTtlSec")}
                error={Boolean(errors.inferenceCredentialHelperTtlSec)}
                value={bagNumberString(bag, "inferenceCredentialHelperTtlSec")}
                onValueChange={(val) => patchProvider({ inferenceCredentialHelperTtlSec: parseOptionalNumber(val) })}
                placeholder="3600"
              />
            </SetupFieldRow>
          </div>
        </div>

        {helperResult ? (
          <div
            className={`mt-3 rounded-lg border p-3 text-xs ${
              helperResult.state === "success"
                ? "border-success-000/40 bg-success-100/10 text-primary"
                : helperResult.state === "warning"
                  ? "border-accent-brand bg-accent-brand/10 text-primary"
                  : "border-danger-200 bg-danger-100/10 text-primary"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">
                {helperResult.state === "success"
                  ? (isZh ? "脚本返回了有效凭据" : "Helper returned a valid credential")
                  : helperResult.state === "warning"
                    ? (isZh ? "凭据已解析，但存在警告" : "Credential parsed, with warnings")
                    : (isZh ? "无法运行凭据辅助脚本" : "Couldn’t run the helper")}
              </span>
              <span className="text-[11px] text-muted">{(helperResult.elapsedMs / 1000).toFixed(2)} s</span>
            </div>
            <p className="mt-1 text-[11px] text-secondary">
              {helperResult.ok
                ? helperResult.outputFormat === "json"
                  ? (isZh ? `JSON 输出（${helperResult.headerCount} 个请求头），解析成功。` : `JSON output with ${helperResult.headerCount} auth header(s), parsed cleanly.`)
                  : (isZh ? "纯 Token 输出，解析成功。" : "Bare token output, parsed cleanly.")
                : helperResult.spawnError || helperResult.parseErrorReason || helperResult.stderrRedacted || `Exit code: ${helperResult.exitCode ?? "unknown"}`}
            </p>
          </div>
        ) : null}
      </SetupCard>

      <SetupCard
        title={isZh ? "模型" : "Models"}
        description={isZh ? "配置模型选择器中可用的模型名称及 1M 上下文支持。" : "Configure model IDs exposed in the model picker and optional 1M context support."}
      >
        <div className="flex flex-col gap-2">
          {models.length === 0 ? (
            <p className="text-xs text-muted">{isZh ? "尚未配置模型。请添加至少一个后端支持的模型 ID。" : "No models configured yet. Add one or more model IDs served by your backend."}</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {models.map((model, idx) => (
                <div key={`${model.name}-${idx}`} className="flex items-center justify-between gap-3 rounded-lg border border-border-300/60 bg-bg-000 px-3 py-2 text-xs">
                  <code className="min-w-0 flex-1 truncate font-mono text-primary">{model.name}</code>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[11px] text-muted">1M</span>
                    <OfficialSwitch
                      size="small"
                      disabled={isFieldLocked("inferenceModels")}
                      checked={Boolean(model.supports1m)}
                      onCheckedChange={(checked) =>
                        onPatch({
                          inferenceModels: models.map((item, i) => (i === idx ? { ...item, supports1m: checked ? true : undefined } : item)),
                        })
                      }
                      aria-label={`${model.name} 1M context`}
                    />
                    {!isFieldLocked("inferenceModels") ? (
                      <button
                        type="button"
                        onClick={() => {
                          const next = models.filter((_, i) => i !== idx);
                          onPatch({ inferenceModels: next.length > 0 ? next : undefined });
                        }}
                        className="ml-1 text-[11px] text-danger hover:underline"
                      >
                        {isZh ? "移除" : "Remove"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isFieldLocked("inferenceModels") ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <OfficialTextInput
                size="sm"
                className="min-w-[200px] flex-1"
                value={newModelName}
                onValueChange={setNewModelName}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addModel(); } }}
                placeholder="claude-sonnet-4-6"
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-secondary">
                <input type="checkbox" checked={newModel1m} onChange={(event) => setNewModel1m(event.target.checked)} />
                <span>1M</span>
              </label>
              <button type="button" disabled={!newModelName.trim()} onClick={addModel} className={officialButtonClass({ variant: "secondary", size: "sm" })}>
                {isZh ? "添加模型" : "Add model"}
              </button>
            </div>
          ) : null}
        </div>
      </SetupCard>

      <SetupCard
        title={isZh ? "网络代理" : "Network proxy"}
        description={isZh ? "可选的出站 HTTP/HTTPS 代理，用于第三方 CLI 与渲染进程网络请求。" : "Optional outbound proxy settings applied to third-party inference and renderer traffic."}
      >
        <div className="flex flex-col divide-y divide-border-200">
          <SetupFieldRow label={isZh ? "HTTP 代理" : "HTTP Proxy"} error={errors.inferenceHttpProxy} lockedReason={lockText("inferenceHttpProxy")}>
            <OfficialTextInput size="sm" disabled={isFieldLocked("inferenceHttpProxy")} error={Boolean(errors.inferenceHttpProxy)} value={bagString(bag, "inferenceHttpProxy")} onValueChange={(val) => onPatch({ inferenceHttpProxy: val })} placeholder="http://127.0.0.1:7890" />
          </SetupFieldRow>
          <SetupFieldRow label={isZh ? "HTTPS 代理" : "HTTPS Proxy"} error={errors.inferenceHttpsProxy} lockedReason={lockText("inferenceHttpsProxy")}>
            <OfficialTextInput size="sm" disabled={isFieldLocked("inferenceHttpsProxy")} error={Boolean(errors.inferenceHttpsProxy)} value={bagString(bag, "inferenceHttpsProxy")} onValueChange={(val) => onPatch({ inferenceHttpsProxy: val })} placeholder="http://127.0.0.1:7890" />
          </SetupFieldRow>
          <SetupFieldRow label={isZh ? "代理绕过列表 (No Proxy)" : "No Proxy"} description={isZh ? "以逗号分隔的直连主机名列表。" : "Comma-separated hostnames that bypass the proxy."} lockedReason={lockText("inferenceNoProxy")}>
            <OfficialTextInput size="sm" disabled={isFieldLocked("inferenceNoProxy")} value={bagString(bag, "inferenceNoProxy")} onValueChange={(val) => onPatch({ inferenceNoProxy: val })} placeholder="127.0.0.1,localhost,.corp.internal" />
          </SetupFieldRow>
        </div>
      </SetupCard>
    </div>
  );
}
