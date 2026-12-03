import { useState } from "react";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import { setup3pBridge } from "./setup3pBridge";
import {
  formatKeyValueRecord,
  getBannerText,
  updateBannerValue,
  type SetupBag,
} from "./setup3pSchema";
import {
  SetupCard,
  SetupFieldRow,
  SetupToggleRow,
  bagNumberString,
  bagString,
  parseOptionalNumber,
} from "./SetupFieldPrimitives";

type SectionBaseProps = {
  bag: SetupBag;
  errors: Record<string, string>;
  readOnly: boolean;
  lockedKeys: Set<string>;
  isZh: boolean;
  onPatch: (patch: Partial<SetupBag>) => void;
};

export function SetupSandboxSection({
  bag,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
}: Omit<SectionBaseProps, "errors">) {
  const [newWorkspaceFolder, setNewWorkspaceFolder] = useState("");
  const workspaceFolders = Array.isArray(bag.allowedWorkspaceFolders)
    ? bag.allowedWorkspaceFolders
    : [];
  const foldersLocked = readOnly || lockedKeys.has("allowedWorkspaceFolders");

  const addWorkspaceFolder = (folder: string) => {
    const trimmed = folder.trim();
    if (!trimmed || workspaceFolders.includes(trimmed)) return;
    onPatch({ allowedWorkspaceFolders: [...workspaceFolders, trimmed] });
    setNewWorkspaceFolder("");
  };

  const removeWorkspaceFolder = (folder: string) => {
    const next = workspaceFolders.filter((f) => f !== folder);
    onPatch({ allowedWorkspaceFolders: next.length > 0 ? next : undefined });
  };

  return (
    <div className="flex flex-col gap-4">
      <SetupCard title={isZh ? "沙盒与能力" : "Sandbox & capabilities"}>
        <div className="flex flex-col divide-y divide-border-200">
          <SetupToggleRow
            label={isZh ? "强制 Cowork 使用完整虚拟机沙盒" : "Require Cowork full VM sandbox"}
            description={
              isZh
                ? "强制 Cowork 会话运行在隔离虚拟机内而非本机 host-loop。"
                : "Always run Cowork sessions inside the isolated VM instead of host loop."
            }
            disabled={readOnly || lockedKeys.has("requireCoworkFullVmSandbox")}
            checked={Boolean(bag.requireCoworkFullVmSandbox)}
            onCheckedChange={(checked) => onPatch({ requireCoworkFullVmSandbox: checked })}
          />
          <SetupToggleRow
            label={isZh ? "启用内置浏览器" : "Built-in browser"}
            description={
              isZh
                ? "允许会话使用内置浏览器能力（默认开启）。"
                : "Allow sessions to use the built-in browser capability (enabled by default)."
            }
            disabled={readOnly || lockedKeys.has("builtinBrowserEnabled")}
            checked={bag.builtinBrowserEnabled !== false}
            onCheckedChange={(checked) => onPatch({ builtinBrowserEnabled: checked })}
          />
          <SetupToggleRow
            label={isZh ? "启用桌面端 Claude Code" : "Claude Code for Desktop"}
            description={
              isZh
                ? "允许使用本地 Claude Code 标签页与会话（默认开启）。"
                : "Enable local Claude Code sessions in Desktop (enabled by default)."
            }
            disabled={readOnly || lockedKeys.has("isClaudeCodeForDesktopEnabled")}
            checked={bag.isClaudeCodeForDesktopEnabled !== false}
            onCheckedChange={(checked) => onPatch({ isClaudeCodeForDesktopEnabled: checked })}
          />
          <SetupToggleRow
            label={isZh ? "启用 Cowork 标签页" : "Cowork tab"}
            description={
              isZh
                ? "在桌面端中显示并启用 Cowork 模式（默认开启）。"
                : "Show and enable Cowork mode in Desktop (enabled by default)."
            }
            disabled={readOnly || lockedKeys.has("coworkTabEnabled")}
            checked={bag.coworkTabEnabled !== false}
            onCheckedChange={(checked) => onPatch({ coworkTabEnabled: checked })}
          />
        </div>
      </SetupCard>

      <SetupCard
        title={isZh ? "允许的工作区目录" : "Allowed workspace folders"}
        description={
          isZh
            ? "仅允许会话打开以下路径（留空则允许任意目录）。"
            : "Restrict workspace access to these directories (leave empty for unrestricted)."
        }
      >
        <div className="flex flex-col gap-2">
          {workspaceFolders.map((folder) => (
            <div
              key={folder}
              className="flex items-center justify-between gap-2 rounded-lg border border-border-300/60 bg-bg-000 px-3 py-1.5 text-xs"
            >
              <code className="min-w-0 flex-1 truncate font-mono text-primary">{folder}</code>
              {!foldersLocked ? (
                <button
                  type="button"
                  onClick={() => removeWorkspaceFolder(folder)}
                  className="text-[11px] text-danger hover:underline"
                >
                  {isZh ? "移除" : "Remove"}
                </button>
              ) : null}
            </div>
          ))}
          {!foldersLocked ? (
            <div className="flex items-center gap-2 pt-1">
              <OfficialTextInput
                size="sm"
                className="flex-1"
                value={newWorkspaceFolder}
                onValueChange={setNewWorkspaceFolder}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addWorkspaceFolder(newWorkspaceFolder);
                  }
                }}
                placeholder="/Users/me/workspace"
              />
              <button
                type="button"
                onClick={async () => {
                  const picked = await setup3pBridge.pickFolder();
                  if (picked) addWorkspaceFolder(picked);
                }}
                className={officialButtonClass({ variant: "secondary", size: "sm" })}
              >
                {isZh ? "浏览" : "Browse"}
              </button>
              <button
                type="button"
                disabled={!newWorkspaceFolder.trim()}
                onClick={() => addWorkspaceFolder(newWorkspaceFolder)}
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

export function SetupLimitsSection({
  bag,
  errors,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
}: SectionBaseProps) {
  const locked = (key: string) => readOnly || lockedKeys.has(key);

  return (
    <div className="flex flex-col gap-4">
      <SetupCard title={isZh ? "自动更新" : "Updates"}>
        <div className="flex flex-col divide-y divide-border-200">
          <SetupToggleRow
            label={isZh ? "禁用自动更新" : "Disable automatic updates"}
            description={
              isZh
                ? "禁止自动检查与下载客户端更新。"
                : "Prevent Claude Desktop from downloading updates automatically."
            }
            disabled={locked("disableAutoUpdates")}
            checked={Boolean(bag.disableAutoUpdates)}
            onCheckedChange={(checked) => onPatch({ disableAutoUpdates: checked })}
          />
          <SetupFieldRow
            label={isZh ? "自动更新强制窗口（小时）" : "Auto-updater enforcement window (hours)"}
            error={errors.autoUpdaterEnforcementHours}
          >
            <OfficialTextInput
              size="sm"
              type="number"
              disabled={locked("autoUpdaterEnforcementHours")}
              error={Boolean(errors.autoUpdaterEnforcementHours)}
              value={bagNumberString(bag, "autoUpdaterEnforcementHours")}
              onValueChange={(val) =>
                onPatch({ autoUpdaterEnforcementHours: parseOptionalNumber(val) })
              }
              placeholder="72"
            />
          </SetupFieldRow>
        </div>
      </SetupCard>

      <SetupCard title={isZh ? "Token 限额" : "Token limits"}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SetupFieldRow
            label={isZh ? "单窗口最大 Token 数" : "Max tokens per window"}
            error={errors.inferenceMaxTokensPerWindow}
          >
            <OfficialTextInput
              size="sm"
              type="number"
              disabled={locked("inferenceMaxTokensPerWindow")}
              error={Boolean(errors.inferenceMaxTokensPerWindow)}
              value={bagNumberString(bag, "inferenceMaxTokensPerWindow")}
              onValueChange={(val) =>
                onPatch({ inferenceMaxTokensPerWindow: parseOptionalNumber(val) })
              }
              placeholder="1000000"
            />
          </SetupFieldRow>
          <SetupFieldRow
            label={isZh ? "Token 限额窗口（小时）" : "Token limit window (hours)"}
            error={errors.inferenceTokenWindowHours}
          >
            <OfficialTextInput
              size="sm"
              type="number"
              disabled={locked("inferenceTokenWindowHours")}
              error={Boolean(errors.inferenceTokenWindowHours)}
              value={bagNumberString(bag, "inferenceTokenWindowHours")}
              onValueChange={(val) =>
                onPatch({ inferenceTokenWindowHours: parseOptionalNumber(val) })
              }
              placeholder="24"
            />
          </SetupFieldRow>
        </div>
      </SetupCard>

      <SetupCard title={isZh ? "会话留存天数" : "Session retention (days)"}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SetupFieldRow
            label={isZh ? "Chat 会话留存" : "Chat retention (days)"}
            error={errors.chatSessionRetentionDays}
          >
            <OfficialTextInput
              size="sm"
              type="number"
              disabled={locked("chatSessionRetentionDays")}
              error={Boolean(errors.chatSessionRetentionDays)}
              value={bagNumberString(bag, "chatSessionRetentionDays")}
              onValueChange={(val) =>
                onPatch({ chatSessionRetentionDays: parseOptionalNumber(val) })
              }
              placeholder="30"
            />
          </SetupFieldRow>
          <SetupFieldRow
            label={isZh ? "Code 会话留存" : "Code retention (days)"}
            error={errors.codeSessionRetentionDays}
          >
            <OfficialTextInput
              size="sm"
              type="number"
              disabled={locked("codeSessionRetentionDays")}
              error={Boolean(errors.codeSessionRetentionDays)}
              value={bagNumberString(bag, "codeSessionRetentionDays")}
              onValueChange={(val) =>
                onPatch({ codeSessionRetentionDays: parseOptionalNumber(val) })
              }
              placeholder="30"
            />
          </SetupFieldRow>
          <SetupFieldRow
            label={isZh ? "Cowork 会话留存" : "Cowork retention (days)"}
            error={errors.coworkSessionRetentionDays}
          >
            <OfficialTextInput
              size="sm"
              type="number"
              disabled={locked("coworkSessionRetentionDays")}
              error={Boolean(errors.coworkSessionRetentionDays)}
              value={bagNumberString(bag, "coworkSessionRetentionDays")}
              onValueChange={(val) =>
                onPatch({ coworkSessionRetentionDays: parseOptionalNumber(val) })
              }
              placeholder="30"
            />
          </SetupFieldRow>
        </div>
      </SetupCard>
    </div>
  );
}

export function SetupTelemetrySection({
  bag,
  errors,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
}: SectionBaseProps) {
  const locked = (key: string) => readOnly || lockedKeys.has(key);

  return (
    <div className="flex flex-col gap-4">
      <SetupCard title={isZh ? "遥测与隐私" : "Telemetry & privacy"}>
        <div className="flex flex-col divide-y divide-border-200">
          <SetupToggleRow
            label={isZh ? "禁用非必要遥测" : "Disable nonessential telemetry"}
            description={isZh ? "关闭产品使用分析事件。" : "Opt out of optional analytics events."}
            disabled={locked("disableNonessentialTelemetry")}
            checked={Boolean(bag.disableNonessentialTelemetry)}
            onCheckedChange={(checked) => onPatch({ disableNonessentialTelemetry: checked })}
          />
          <SetupToggleRow
            label={isZh ? "禁用必要遥测" : "Disable essential telemetry"}
            description={isZh ? "关闭崩溃与诊断上报。" : "Opt out of crash and diagnostic reports."}
            disabled={locked("disableEssentialTelemetry")}
            checked={Boolean(bag.disableEssentialTelemetry)}
            onCheckedChange={(checked) => onPatch({ disableEssentialTelemetry: checked })}
          />
          <SetupToggleRow
            label={isZh ? "禁用非必要网络服务" : "Disable nonessential services"}
            description={
              isZh
                ? "禁止推理之外的后台辅助网络请求。"
                : "Block background auxiliary service requests."
            }
            disabled={locked("disableNonessentialServices")}
            checked={Boolean(bag.disableNonessentialServices)}
            onCheckedChange={(checked) => onPatch({ disableNonessentialServices: checked })}
          />
          <SetupFieldRow label={isZh ? "部署组织 UUID" : "Deployment Organization UUID"}>
            <OfficialTextInput
              size="sm"
              disabled={locked("deploymentOrganizationUuid")}
              value={bagString(bag, "deploymentOrganizationUuid")}
              onValueChange={(val) => onPatch({ deploymentOrganizationUuid: val })}
              placeholder="00000000-0000-0000-0000-000000000000"
            />
          </SetupFieldRow>
        </div>
      </SetupCard>

      <SetupCard
        title={isZh ? "OpenTelemetry (OTLP)" : "OpenTelemetry (OTLP)"}
        description={
          isZh
            ? "将指标与日志导出到企业自建 OTLP 收集器。"
            : "Export usage metrics and logs to your organization’s OTLP collector."
        }
      >
        <div className="flex flex-col divide-y divide-border-200">
          <SetupFieldRow
            label={isZh ? "OTLP 端点 URL" : "OTLP Endpoint URL"}
            error={errors.otlpEndpoint}
          >
            <OfficialTextInput
              size="sm"
              disabled={locked("otlpEndpoint")}
              error={Boolean(errors.otlpEndpoint)}
              value={bagString(bag, "otlpEndpoint")}
              onValueChange={(val) => onPatch({ otlpEndpoint: val })}
              placeholder="https://otel.example.com/v1/metrics"
            />
          </SetupFieldRow>
          <SetupFieldRow label={isZh ? "OTLP 协议" : "OTLP Protocol"}>
            <select
              disabled={locked("otlpProtocol")}
              value={bagString(bag, "otlpProtocol") || "http/protobuf"}
              onChange={(event) => onPatch({ otlpProtocol: event.target.value })}
              className="h-8 rounded-md border border-border-300 bg-bg-000 px-2.5 text-xs text-primary disabled:opacity-50"
            >
              <option value="http/protobuf">http/protobuf</option>
              <option value="http/json">http/json</option>
              <option value="grpc">grpc</option>
            </select>
          </SetupFieldRow>
          <SetupFieldRow
            label={isZh ? "OTLP 请求头" : "OTLP Headers"}
            description={
              isZh
                ? "以逗号分隔的 key=value 认证头（导出脱敏 JSON 时自动隐藏）。"
                : "Comma-separated key=value auth headers (redacted when copying JSON)."
            }
          >
            <OfficialTextInput
              size="sm"
              type="password"
              disabled={locked("otlpHeaders")}
              value={formatKeyValueRecord(bag.otlpHeaders)}
              onValueChange={(val) => onPatch({ otlpHeaders: val || undefined })}
              placeholder="Authorization=Bearer ..."
            />
          </SetupFieldRow>
          <SetupFieldRow
            label={isZh ? "OTLP 资源属性" : "OTLP Resource Attributes"}
            description={
              isZh
                ? "附加到遥测事件的逗号分隔 key=value 属性。"
                : "Comma-separated key=value resource attributes attached to telemetry."
            }
          >
            <OfficialTextInput
              size="sm"
              disabled={locked("otlpResourceAttributes")}
              value={formatKeyValueRecord(bag.otlpResourceAttributes)}
              onValueChange={(val) => onPatch({ otlpResourceAttributes: val || undefined })}
              placeholder="deployment.environment=prod,team=platform"
            />
          </SetupFieldRow>
        </div>
      </SetupCard>
    </div>
  );
}

export function SetupAppearanceSection({
  bag,
  readOnly,
  lockedKeys,
  isZh,
  onPatch,
}: Omit<SectionBaseProps, "errors">) {
  const locked = (key: string) => readOnly || lockedKeys.has(key);

  return (
    <SetupCard title={isZh ? "外观与部署模式" : "Appearance & deployment"}>
      <div className="flex flex-col divide-y divide-border-200">
        <SetupToggleRow
          label={isZh ? "隐藏 Anthropic 登录选项" : "Hide Anthropic sign-in option"}
          description={
            isZh
              ? "禁用部署模式选择器，始终进入第三方推理。"
              : "Disable deployment mode chooser and always use third-party inference."
          }
          disabled={locked("disableDeploymentModeChooser")}
          checked={Boolean(bag.disableDeploymentModeChooser)}
          onCheckedChange={(checked) => onPatch({ disableDeploymentModeChooser: checked })}
        />
        <SetupFieldRow label={isZh ? "部署显示名称" : "Deployment display name"}>
          <OfficialTextInput
            size="sm"
            disabled={locked("deploymentDisplayName")}
            value={bagString(bag, "deploymentDisplayName")}
            onValueChange={(val) => onPatch({ deploymentDisplayName: val })}
            placeholder="Acme AI"
          />
        </SetupFieldRow>
        <SetupFieldRow label={isZh ? "部署副标题" : "Deployment display subtitle"}>
          <OfficialTextInput
            size="sm"
            disabled={locked("deploymentDisplaySubtitle")}
            value={bagString(bag, "deploymentDisplaySubtitle")}
            onValueChange={(val) => onPatch({ deploymentDisplaySubtitle: val })}
            placeholder="Managed by Acme IT"
          />
        </SetupFieldRow>
        <SetupFieldRow label={isZh ? "组织公告横幅" : "Organization notice banner"}>
          <OfficialTextInput
            size="sm"
            disabled={locked("banner")}
            value={getBannerText(bag.banner)}
            onValueChange={(val) => onPatch({ banner: updateBannerValue(bag.banner, val) })}
            placeholder="All prompts are subject to corporate policy."
          />
        </SetupFieldRow>
      </div>
    </SetupCard>
  );
}
