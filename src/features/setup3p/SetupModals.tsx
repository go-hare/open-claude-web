import { OfficialModal } from "../shared/OfficialModal";
import { officialButtonClass } from "../shared/buttonClasses";
import {
  normalizeBagForWrite,
  sanitizeImportedValue,
  type SetupBag,
  type SetupCategoryId,
  type SetupCategoryMeta,
} from "./setup3pSchema";

export type PendingDiscardAction =
  | { kind: "switch"; targetId: string }
  | { kind: "new"; initial: string }
  | { kind: "duplicate"; initial: string }
  | { kind: "import" }
  | null;

export function triggerBrowserDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "") || "claude-3p-config";
}

export async function parseImportedSetupFile(
  file: File,
  isZh: boolean,
): Promise<{ ok: true; bag: SetupBag; baseName: string } | { ok: false; error: string }> {
  if (file.size > 2 * 1024 * 1024) {
    return {
      ok: false,
      error: isZh ? "无法导入：文件过大。" : "Couldn’t import the file. It’s too large.",
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return {
      ok: false,
      error: isZh ? "无法导入：文件不是有效的 JSON。" : "Couldn’t import the file. It isn’t valid JSON.",
    };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      error: isZh
        ? "无法导入：未包含任何配置项。"
        : "Couldn’t import the file. It doesn’t contain any configuration settings.",
    };
  }
  const bag = normalizeBagForWrite(sanitizeImportedValue(parsed) as SetupBag);
  if (Object.keys(bag).length === 0) {
    return {
      ok: false,
      error: isZh
        ? "无法导入：未包含任何配置项。"
        : "Couldn’t import the file. It doesn’t contain any configuration settings.",
    };
  }
  const baseName = file.name.replace(/\.json$/i, "") || (isZh ? "导入的配置" : "Imported");
  return { ok: true, bag, baseName };
}

export function SetupStatusShell({
  mode,
  error,
  isZh,
  onRetry,
}: {
  mode: "loading" | "error";
  error?: string | null;
  isZh: boolean;
  onRetry?: () => void;
}) {
  if (mode === "loading") {
    return (
      <div
        className="draggable-none flex h-screen flex-col items-center justify-center bg-surface-1 text-xs text-muted"
        data-testid="setup-desktop-3p-root"
      >
        {isZh ? "正在加载配置…" : "Loading configuration…"}
      </div>
    );
  }
  return (
    <div
      className="draggable-none flex h-screen flex-col items-center justify-center gap-3 bg-surface-1 text-muted"
      data-testid="setup-desktop-3p-root"
    >
      <div className="text-sm text-primary">
        {isZh ? "无法加载配置" : "Couldn’t load configuration"}
      </div>
      {error ? <p className="max-w-md text-center text-xs text-danger">{error}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className={officialButtonClass({ variant: "secondary", size: "sm" })}
        >
          {isZh ? "重试" : "Retry"}
        </button>
      ) : null}
    </div>
  );
}

export function SetupCategoryHeader({
  categoryId,
  meta,
  isManaged,
  bootstrapConfigured,
  isZh,
}: {
  categoryId: SetupCategoryId;
  meta: SetupCategoryMeta;
  isManaged: boolean;
  bootstrapConfigured: boolean;
  isZh: boolean;
}) {
  const description =
    categoryId === "source"
      ? bootstrapConfigured
        ? isZh
          ? meta.descriptionWhenConfiguredZh
          : meta.descriptionWhenConfigured
        : isZh
          ? meta.descriptionZh
          : meta.description
      : meta.description
        ? isZh
          ? meta.descriptionZh
          : meta.description
        : null;

  return (
    <>
      {isManaged ? (
        <div className="mb-3.5 rounded-lg border border-border-300 bg-surface-3 px-3.5 py-2.5 text-xs text-primary">
          {isZh
            ? "此配置由您的组织托管。如需修改，请联系 IT 管理员。"
            : "This configuration is managed by your organization. Contact your IT administrator to make changes."}
        </div>
      ) : null}
      <h2 className="mb-1 text-lg font-semibold text-primary">
        {isZh ? meta.titleZh : meta.title}
      </h2>
      {description ? <p className="text-xs text-muted">{description}</p> : null}
      <div className="h-4" />
      {meta.banner ? (
        <div className="mb-3.5 rounded-lg border border-border-300 bg-surface-3 px-3.5 py-2.5 text-xs text-secondary">
          {isZh ? meta.bannerZh : meta.banner}
        </div>
      ) : null}
    </>
  );
}

type ApplyChangesModalProps = {
  isOpen: boolean;
  dirty: boolean;
  busy: boolean;
  isZh: boolean;
  onClose: () => void;
  onCommit: (withRestart: boolean) => void;
};

export function ApplyChangesModal({
  isOpen,
  dirty,
  busy,
  isZh,
  onClose,
  onCommit,
}: ApplyChangesModalProps) {
  const safeClose = () => {
    if (!busy) onClose();
  };

  return (
    <OfficialModal
      isOpen={isOpen}
      onClose={safeClose}
      autoCloseOnFocusOut={!busy}
      closeOnEscapeKeydown={!busy}
      modalSize="sm"
      title={
        dirty
          ? isZh
            ? "保存并重启？"
            : "Save & Restart?"
          : isZh
            ? "重新启动 Claude？"
            : "Relaunch Claude?"
      }
      subtitle={
        dirty
          ? isZh
            ? "更改将被保存。Claude 需要重启以启用新配置。"
            : "Your changes will be saved. Claude needs to relaunch to start using them."
          : isZh
            ? "更改已保存。Claude 需要重启以启用新配置。"
            : "Your changes have been saved. Claude needs to relaunch to start using them."
      }
    >
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={safeClose}
          className={officialButtonClass({ variant: "secondary", size: "sm" })}
        >
          {isZh ? "稍后" : "Later"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onCommit(false)}
          className={officialButtonClass({ variant: "secondary", size: "sm" })}
        >
          {isZh ? "仅应用不重启" : "Apply without restarting"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onCommit(true)}
          className={officialButtonClass({ variant: "primary", size: "sm" })}
        >
          {dirty
            ? isZh
              ? "保存并重启"
              : "Save & Restart"
            : isZh
              ? "立即重启"
              : "Relaunch now"}
        </button>
      </div>
    </OfficialModal>
  );
}

type DiscardChangesModalProps = {
  action: PendingDiscardAction;
  isZh: boolean;
  onCancel: () => void;
  onConfirmDiscard: (action: Exclude<PendingDiscardAction, null>) => void;
};

export function DiscardChangesModal({
  action,
  isZh,
  onCancel,
  onConfirmDiscard,
}: DiscardChangesModalProps) {
  return (
    <OfficialModal
      isOpen={action !== null}
      onClose={onCancel}
      modalSize="sm"
      title={isZh ? "放弃未保存的更改？" : "Discard unsaved changes?"}
      subtitle={
        isZh
          ? "当前配置有尚未保存的修改，继续此操作后将会丢失。"
          : "This configuration has changes that haven’t been saved. They will be lost."
      }
    >
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={officialButtonClass({ variant: "secondary", size: "sm" })}
        >
          {isZh ? "继续编辑" : "Keep editing"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (action) onConfirmDiscard(action);
          }}
          className={officialButtonClass({ variant: "danger", size: "sm" })}
        >
          {isZh ? "放弃" : "Discard"}
        </button>
      </div>
    </OfficialModal>
  );
}
