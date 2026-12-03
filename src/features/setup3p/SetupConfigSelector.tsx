import { useEffect, useRef, useState } from "react";
import { OfficialModal } from "../shared/OfficialModal";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import type { SetupConfigEntry, SetupPlatform } from "./setup3pBridge";

export type ConfigPromptKind = "duplicate" | "rename" | "new";

export type ConfigPromptState = {
  kind: ConfigPromptKind;
  initial: string;
} | null;

type SetupConfigSelectorProps = {
  entries: SetupConfigEntry[];
  currentId: string;
  appliedId: string;
  isManaged: boolean;
  isDotClaudeMode?: boolean;
  platform: SetupPlatform;
  isZh: boolean;
  onSwitchTo: (id: string) => void;
  onPrompt: (kind: ConfigPromptKind, initial: string) => void;
  onImport: () => void;
  onReveal: () => void;
  onDelete: () => void;
};

function StatusDot({ colorClass }: { colorClass: string }) {
  return <span aria-hidden className={`inline-block size-1.5 shrink-0 rounded-full ${colorClass}`} />;
}

/**
 * Mirrors official 2.31226.1 `It` config selector in c71860c77-D_5H5Q2a.js.
 */
export function SetupConfigSelector({
  entries,
  currentId,
  appliedId,
  isManaged,
  isDotClaudeMode = false,
  platform,
  isZh,
  onSwitchTo,
  onPrompt,
  onImport,
  onReveal,
  onDelete,
}: SetupConfigSelectorProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (isManaged) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md border border-border-300 bg-surface-3 px-2.5 py-[5px] text-xs text-primary">
        <StatusDot colorClass="bg-fill-accent" />
        <span className="font-medium">{isZh ? "组织托管" : "Organization-managed"}</span>
      </div>
    );
  }

  const currentEntry = entries.find((entry) => entry.id === currentId);
  const currentName = currentEntry?.name ?? (isZh ? "未命名" : "Untitled");
  const isApplied = currentId !== "" && currentId === appliedId;
  const revealLabel =
    platform === "win32"
      ? isZh
        ? "在资源管理器中显示"
        : "Show in Explorer"
      : platform === "linux"
        ? isZh
          ? "在文件管理器中显示"
          : "Show in file manager"
        : isZh
          ? "在访达中显示"
          : "Reveal in Finder";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={isZh ? `选择配置：${currentName}` : `Select configuration: ${currentName}`}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-2 rounded-md border border-border-300 bg-surface-3 px-2.5 text-xs font-medium text-primary hover:bg-surface-0"
      >
        <StatusDot colorClass={isApplied ? "bg-fill-success" : "bg-text-400"} />
        <span className="max-w-[180px] truncate">{currentName}</span>
        <span aria-hidden className="text-[10px] text-muted">
          ▾
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1.5 w-64 overflow-hidden rounded-xl border border-border-300 bg-bg-000 py-1 shadow-xl"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-medium text-muted">
            {isZh ? "配置列表" : "Configurations"}
          </div>
          <div className="max-h-56 overflow-y-auto px-1">
            {entries.map((entry) => {
              const selected = entry.id === currentId;
              const applied = entry.id === appliedId;
              const desc = entry.provider
                ? `${entry.provider}${entry.note ? ` · ${entry.note}` : ""}`
                : null;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    setOpen(false);
                    onSwitchTo(entry.id);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-alpha-1 ${
                    selected ? "bg-alpha-1 font-medium text-primary" : "text-primary"
                  }`}
                >
                  <span aria-hidden className="w-3 shrink-0 text-center text-[11px]">
                    {selected ? "✓" : ""}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{entry.name}</div>
                    {desc ? <div className="truncate text-[11px] text-muted">{desc}</div> : null}
                  </div>
                  {applied ? (
                    <span className="shrink-0 rounded-full bg-success-100/15 px-1.5 py-0.5 text-[10px] font-medium text-success">
                      {isZh ? "已应用" : "applied"}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="my-1 h-px bg-alpha-4" />

          <div className="px-1">
            <button
              type="button"
              role="menuitem"
              disabled={isDotClaudeMode}
              onClick={() => {
                setOpen(false);
                onPrompt(
                  "duplicate",
                  isZh ? `${currentName} 副本` : `${currentName} copy`,
                );
              }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isZh ? "创建副本…" : "Duplicate…"}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isDotClaudeMode}
              onClick={() => {
                setOpen(false);
                onPrompt("rename", currentName);
              }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isZh ? "重命名…" : "Rename…"}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isDotClaudeMode}
              onClick={() => {
                setOpen(false);
                onPrompt("new", isZh ? "未命名" : "Untitled");
              }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isZh ? "新建配置" : "New configuration"}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isDotClaudeMode}
              onClick={() => {
                setOpen(false);
                onImport();
              }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isZh ? "导入配置…" : "Import configuration…"}
            </button>
          </div>

          <div className="my-1 h-px bg-alpha-4" />

          <div className="px-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onReveal();
              }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1"
            >
              {revealLabel}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isDotClaudeMode || entries.length <= 1}
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-danger hover:bg-alpha-1 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isZh ? "删除" : "Delete"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type ConfigNamePromptDialogProps = {
  prompt: ConfigPromptState;
  isZh: boolean;
  onConfirm: (kind: ConfigPromptKind, name: string) => void;
  onCancel: () => void;
};

export function ConfigNamePromptDialog({
  prompt,
  isZh,
  onConfirm,
  onCancel,
}: ConfigNamePromptDialogProps) {
  const [value, setValue] = useState(prompt?.initial ?? "");

  useEffect(() => {
    setValue(prompt?.initial ?? "");
  }, [prompt]);

  const title =
    prompt?.kind === "rename"
      ? isZh
        ? "重命名配置"
        : "Rename configuration"
      : prompt?.kind === "duplicate"
        ? isZh
          ? "复制配置"
          : "Duplicate configuration"
        : isZh
          ? "新建配置"
          : "New configuration";

  const trimmed = value.trim();

  return (
    <OfficialModal
      isOpen={prompt !== null}
      onClose={onCancel}
      modalSize="sm"
      title={title}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!prompt || !trimmed) return;
          onConfirm(prompt.kind, trimmed);
        }}
        className="mt-3 flex flex-col gap-4"
      >
        <OfficialTextInput
          autoFocus
          size="sm"
          label={isZh ? "配置名称" : "Configuration name"}
          value={value}
          onValueChange={setValue}
          placeholder={isZh ? "输入配置名称" : "Configuration name"}
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={officialButtonClass({ variant: "secondary", size: "sm" })}
          >
            {isZh ? "取消" : "Cancel"}
          </button>
          <button
            type="submit"
            disabled={!trimmed}
            className={officialButtonClass({ variant: "primary", size: "sm" })}
          >
            {isZh ? "确认" : "Confirm"}
          </button>
        </div>
      </form>
    </OfficialModal>
  );
}

type SetupExportMenuProps = {
  sensitive: boolean;
  isManaged: boolean;
  currentId: string;
  copiedJson: boolean;
  isZh: boolean;
  onCopyRedactedJson: () => void;
  onDownloadJson: () => void;
  onDownloadFirewallTxt: () => void;
  onExportProfile: (format: "mobileconfig" | "reg") => void;
};

export function SetupExportMenu({
  sensitive,
  isManaged,
  currentId,
  copiedJson,
  isZh,
  onCopyRedactedJson,
  onDownloadJson,
  onDownloadFirewallTxt,
  onExportProfile,
}: SetupExportMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={officialButtonClass({ variant: "secondary", size: "sm" })}
      >
        {isZh ? "导出" : "Export"}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1.5 w-64 rounded-xl border border-border-300 bg-bg-000 p-1 shadow-xl"
        >
          {sensitive && !isManaged ? (
            <div className="mx-1 mb-1.5 mt-0.5 rounded-md bg-accent-brand/[0.12] px-2.5 py-2 text-xs leading-normal text-primary">
              {isZh
                ? "此配置包含敏感值，导出文件将以明文写入这些值。"
                : "This configuration contains sensitive values. They will be written to the exported file in plain text."}
            </div>
          ) : null}

          <button
            type="button"
            role="menuitem"
            onClick={onCopyRedactedJson}
            className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1"
          >
            {copiedJson
              ? isZh
                ? "已复制脱敏 JSON"
                : "Copied redacted JSON"
              : isZh
                ? "复制脱敏 JSON"
                : "Copy redacted JSON"}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDownloadJson();
            }}
            className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1"
          >
            {isZh ? "下载 .json" : "Download .json"}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDownloadFirewallTxt();
            }}
            className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1"
          >
            {isZh ? "下载防火墙白名单 .txt" : "Download Firewall .txt"}
          </button>

          {!isManaged && currentId ? (
            <>
              <div className="my-1 h-px bg-alpha-4" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onExportProfile("mobileconfig");
                }}
                className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1"
              >
                {isZh ? "导出 macOS 配置文件 (.mobileconfig)" : "Export macOS profile (.mobileconfig)"}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onExportProfile("reg");
                }}
                className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-primary hover:bg-alpha-1"
              >
                {isZh ? "导出 Windows 注册表 (.reg)" : "Export Windows registry (.reg)"}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
