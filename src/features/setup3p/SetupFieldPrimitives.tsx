import type { ReactNode } from "react";
import { OfficialSwitch } from "../shared/OfficialSwitch";
import { OfficialTextInput } from "../shared/OfficialTextInput";
import { officialButtonClass } from "../shared/buttonClasses";
import type { BootstrapState } from "./setup3pBridge";
import {
  SETUP_CATEGORIES,
  SETUP_CATEGORY_MAP,
  type SetupBag,
  type SetupCategoryId,
  type SetupFieldDescriptor,
  type SetupFieldIssue,
} from "./setup3pSchema";

export function bagString(bag: SetupBag, key: string): string {
  const val = bag[key];
  return typeof val === "string" ? val : "";
}

export function bagNumberString(bag: SetupBag, key: string): string {
  const val = bag[key];
  if (typeof val === "number" && Number.isFinite(val)) return String(val);
  if (typeof val === "string") return val;
  return "";
}

/**
 * Parse a numeric text field cleanly without ever producing NaN in draftBag.
 */
export function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function SetupCard({
  title,
  description,
  action,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border-0.5 bg-surface-1 p-4" data-testid="setup-card">
      {title || action ? (
        <div className="mb-2 flex min-h-7 items-center justify-between gap-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-primary">
            {title}
          </div>
          {action}
        </div>
      ) : null}
      {description ? <div className="-mt-1 mb-3 text-xs text-muted">{description}</div> : null}
      {children}
    </div>
  );
}

type FieldRowProps = {
  label: string;
  description?: string;
  error?: string;
  required?: boolean;
  lockedReason?: string;
  children: ReactNode;
};

export function SetupFieldRow({
  label,
  description,
  error,
  required,
  lockedReason,
  children,
}: FieldRowProps) {
  return (
    <div className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-primary">
          {label}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </span>
        {lockedReason ? <span className="text-[11px] text-muted">{lockedReason}</span> : null}
      </div>
      {description ? <p className="text-[11px] leading-normal text-muted">{description}</p> : null}
      {children}
      {error ? <p className="text-[11px] text-danger">{error}</p> : null}
    </div>
  );
}

type ToggleRowProps = {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export function SetupToggleRow({
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
      <div>
        <div className="text-xs font-medium text-primary">{label}</div>
        {description ? <div className="text-[11px] text-muted">{description}</div> : null}
      </div>
      <OfficialSwitch
        disabled={disabled}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={label}
      />
    </div>
  );
}

function bootstrapStatusDot(state: BootstrapState | null): string {
  if (!state || !state.configured) return "bg-text-400";
  if (state.health === "ok") return "bg-fill-success";
  if (state.health === "stale" || state.health === "auth" || state.health === "degraded") {
    return "bg-fill-brand";
  }
  if (state.health === "pending") return "bg-text-400 animate-pulse";
  if (state.health === "never") return "bg-text-400";
  return "bg-fill-danger";
}

export function SetupSidebarNav({
  searchQuery,
  activeCategory,
  isSearching,
  isManaged,
  bootstrapConfigured,
  bootstrapState,
  missingByCategory,
  invalidByCategory,
  isZh,
  onSearchChange,
  onSelectCategory,
}: {
  searchQuery: string;
  activeCategory: SetupCategoryId;
  isSearching: boolean;
  isManaged: boolean;
  bootstrapConfigured: boolean;
  bootstrapState: BootstrapState | null;
  missingByCategory: Map<SetupCategoryId, number>;
  invalidByCategory: Map<SetupCategoryId, number>;
  isZh: boolean;
  onSearchChange: (val: string) => void;
  onSelectCategory: (id: SetupCategoryId) => void;
}) {
  return (
    <nav className="flex w-[200px] shrink-0 flex-col gap-0.5 overflow-auto border-r px-2 py-3.5">
      <div className="px-2 pb-1.5">
        <OfficialTextInput
          size="sm"
          value={searchQuery}
          onValueChange={onSearchChange}
          placeholder={isZh ? "搜索设置" : "Search settings"}
          aria-label={isZh ? "搜索设置" : "Search settings"}
        />
      </div>
      {SETUP_CATEGORIES.map((category) => {
        const isSource = category.id === "source";
        const isCurrent = category.id === activeCategory && !isSearching;
        const missingCount = isManaged ? 0 : missingByCategory.get(category.id) ?? 0;
        const invalidCount = isManaged ? 0 : invalidByCategory.get(category.id) ?? 0;
        return (
          <div key={category.id}>
            <button
              type="button"
              onClick={() => onSelectCategory(category.id)}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs ${
                isSource && !bootstrapConfigured ? "text-muted" : "text-primary"
              } ${isCurrent ? "bg-alpha-1 font-medium" : "font-normal hover:bg-surface-0"}`}
            >
              <span className="flex-1 truncate">{isZh ? category.titleZh : category.title}</span>
              {isSource ? (
                bootstrapConfigured ? (
                  <span aria-hidden className={`size-[5px] rounded-full ${bootstrapStatusDot(bootstrapState)}`} />
                ) : null
              ) : invalidCount > 0 ? (
                <span aria-hidden className="size-[6px] rounded-full bg-fill-danger" />
              ) : missingCount > 0 ? (
                <span
                  aria-hidden
                  className="flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-text-400 px-[3px] text-[9px] font-semibold text-muted"
                >
                  {missingCount}
                </span>
              ) : null}
            </button>
          </div>
        );
      })}
    </nav>
  );
}

export function SetupSearchResults({
  searchQuery,
  matches,
  isZh,
  onSelectCategory,
}: {
  searchQuery: string;
  matches: SetupFieldDescriptor[];
  isZh: boolean;
  onSelectCategory: (id: SetupCategoryId) => void;
}) {
  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold text-primary">
        {isZh ? "搜索结果" : "Search results"}
      </h2>
      <p className="mb-4 text-xs text-muted">
        {isZh
          ? `在所有分区中匹配“${searchQuery}”。`
          : `Matching “${searchQuery}” across all sections.`}
      </p>
      {matches.length > 0 ? (
        <SetupCard>
          <div className="flex flex-col gap-2">
            {matches.map((field) => {
              const catMeta = SETUP_CATEGORY_MAP[field.category];
              return (
                <button
                  key={field.key}
                  type="button"
                  onClick={() => onSelectCategory(field.category)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-border-300/60 bg-bg-000 px-3 py-2 text-left text-xs text-secondary hover:bg-alpha-1"
                >
                  <span>
                    <span className="font-medium text-primary">
                      {isZh ? field.labelZh : field.label}
                    </span>
                    <span className="text-muted">
                      {" — "}
                      {isZh ? `位于 ${catMeta.titleZh}` : `configured in ${catMeta.title}`}
                    </span>
                  </span>
                  <span aria-hidden className="text-muted">
                    ›
                  </span>
                </button>
              );
            })}
          </div>
        </SetupCard>
      ) : (
        <div className="text-xs text-muted">{isZh ? "无匹配结果。" : "No matches."}</div>
      )}
    </div>
  );
}

export function SetupFooterBar({
  isManaged,
  dirty,
  busy,
  canSave,
  canApply,
  firstInvalid,
  firstMissing,
  firstMissingCatCount,
  isZh,
  onJumpCategory,
  onDiscard,
  onSave,
  onOpenApply,
}: {
  isManaged: boolean;
  dirty: boolean;
  busy: boolean;
  canSave: boolean;
  canApply: boolean;
  firstInvalid?: SetupFieldIssue;
  firstMissing?: SetupFieldIssue;
  firstMissingCatCount: number;
  isZh: boolean;
  onJumpCategory: (id: SetupCategoryId) => void;
  onDiscard: () => void;
  onSave: () => void;
  onOpenApply: () => void;
}) {
  return (
    <footer className="flex h-[52px] shrink-0 items-center gap-2 border-t bg-bg-100/90 px-4 backdrop-blur-xl">
      <div className="flex-1" />

      {firstInvalid && !isManaged ? (
        <button
          type="button"
          onClick={() => onJumpCategory(firstInvalid.category)}
          className="-my-[5px] flex max-w-[340px] items-center gap-[7px] rounded-md py-[5px] pl-[7px] pr-[9px] text-left text-xs text-muted hover:bg-alpha-1"
        >
          <span aria-hidden className="text-danger">⚠</span>
          <span className="truncate">
            {isZh ? "无效值：" : "Invalid: "}
            <b className="text-primary">{firstInvalid.label}</b>
          </span>
          <span aria-hidden>›</span>
        </button>
      ) : firstMissing && !isManaged ? (
        <button
          type="button"
          onClick={() => onJumpCategory(firstMissing.category)}
          className="-my-[5px] flex max-w-[340px] items-center gap-[7px] rounded-md py-[5px] pl-[7px] pr-[9px] text-left text-xs text-muted hover:bg-alpha-1"
        >
          <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full border border-text-400 px-1 text-[10px] font-semibold text-muted">
            {firstMissingCatCount}
          </span>
          <span className="truncate">
            <b className="text-primary">
              {isZh
                ? SETUP_CATEGORY_MAP[firstMissing.category].titleZh
                : SETUP_CATEGORY_MAP[firstMissing.category].title}
            </b>{" "}
            {firstMissingCatCount === 1
              ? isZh
                ? `需要填写 ${firstMissing.label}`
                : `needs ${firstMissing.label}`
              : isZh
                ? `缺少 ${firstMissingCatCount} 个必填项`
                : `needs ${firstMissingCatCount} fields`}
          </span>
          <span aria-hidden>›</span>
        </button>
      ) : null}

      {!isManaged ? (
        <>
          {dirty ? (
            <button
              type="button"
              disabled={busy}
              onClick={onDiscard}
              className="mr-1 px-1 text-xs text-muted underline-offset-2 hover:text-secondary hover:underline disabled:opacity-50"
            >
              {isZh ? "放弃更改" : "Discard Changes"}
            </button>
          ) : null}
          {dirty ? (
            <button
              type="button"
              disabled={!canSave}
              onClick={onSave}
              className={officialButtonClass({ variant: "secondary", size: "sm" })}
            >
              {isZh ? "保存更改" : "Save Changes"}
            </button>
          ) : null}
          <button
            type="button"
            disabled={!canApply}
            onClick={onOpenApply}
            className={officialButtonClass({ variant: "primary", size: "sm" })}
          >
            {isZh ? "应用更改" : "Apply Changes"}
          </button>
        </>
      ) : null}
    </footer>
  );
}
