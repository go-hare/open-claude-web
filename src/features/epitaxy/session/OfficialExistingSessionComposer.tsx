/**
 * Official existing-session composer (TipTap + footer + usage) — c11959232 / c360a9e1c Effort.
 * Effort chip is OfficialComposerFooter → OfficialEffortControl (not Models extraSections list).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useStore } from "zustand";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { desktopBridge, type SessionSummary } from "../../../adapters/desktopBridge";
import type { LocalSessionsBridge, SendMessageInput } from "../../../adapters/desktopBridge/types";
import { OfficialRNtPlaceholder } from "../../shared/officialRNtPlaceholder";
import { officialTiptapEditorAttributes } from "../../shared/officialTiptapEditorAttributes";
import { handleEmptyDocBeforeInput } from "../../shared/tiptapEmptyDocBeforeInput";
import { useOfficialTypeToComposer } from "../../shared/useOfficialTypeToComposer";
import { Icon } from "../../../shell/icons";
import { OfficialButton } from "../OfficialEpitaxyComponents";
import { OfficialSwitch } from "../../shared/OfficialSwitch";
import { useI18nText } from "../../../i18n/footerMenuMessages";
import { useErrorsOptional } from "../../settings/errorsToast";
import {
  COMPOSER_BASH_PILL_MESSAGES,
  COMPOSER_CHAT_MODE_MESSAGES,
  COMPOSER_FAST_MODE_MESSAGES,
  COMPOSER_GIT_MESSAGES,
  COMPOSER_PLUS_MENU_MESSAGES,
  COMPOSER_SEND_STOP_MESSAGES,
  EFFORT_CONTROL_MESSAGES,
  EFFORT_LEVEL_MESSAGES,
  PERMISSION_MODE_MESSAGES,
} from "../officialCodeChromeMessages";
import { OfficialComposerFooter, parseOfficialComposerLoops } from "../OfficialComposerFooter";
import { useOfficialCodeComposerHideDictation } from "./officialCodeComposerDictation";
import { OfficialEpitaxyBranchRows } from "../OfficialEpitaxyBranchRows";
import { EpitaxyPermissionModeModal } from "../composer/EpitaxyPermissionModeModal";
import { usePermissionModeConfirm } from "../composer/usePermissionModeConfirm";
import { OfficialEpitaxySlashCommandMenu } from "../slash/OfficialEpitaxySlashCommandMenu";
import { OfficialSkillChip } from "../slash/OfficialSkillChip";
import { OfficialSlashCommandSuggestion } from "../slash/OfficialSlashCommandSuggestion";
import type { OfficialSlashCommandMenuProps } from "../slash/OfficialSlashTypes";
import {
  OfficialComposerMentionExtension,
  OfficialComposerMentionNode,
} from "../composer/OfficialComposerMentionExtension";
import { OfficialEpitaxyMentionDropdown } from "../composer/OfficialEpitaxyMentionDropdown";
import { useOfficialComposerMentions } from "../composer/useOfficialComposerMentions";
import { officialInsertCcdFileMention } from "../composer/officialComposerMentionSelect";
import { officialSshConfigForMentions } from "../composer/officialComposerAgentMentions";
import type { EpitaxySessionRef } from "./epitaxyTranscriptActionContext";
import { officialCodeSessionStore } from "./officialCodeSessionStore";
import { InlineToolPermissionApprovals } from "./OfficialToolPermissionApprovals";
import {
  normalizeSelectorModelValue,
  useCodeModelOptions,
} from "../../cowork/composer/useCoworkModelOptions";
import {
  buildOfficialEffortMenuItems,
  catalogTopEffort,
  clampEffortToCatalog,
  cliEffortLevelsForModel,
  normalizeEffortValue,
  officialFastModeModelSupported,
  permissionModeLabel,
  type OfficialEffortLevel,
} from "./officialComposerOptions";
import { useCodePermissionModeOptions } from "../composer/useBypassPermissionsEnabled";
import { setOfficialUltrareviewLaunching } from "./officialUltrareviewLaunch";
import {
  OfficialComposerStagedImages,
  dataUrlToImagePayload,
  type StagedComposerImage,
} from "./OfficialComposerStagedImages";
import type { OfficialEpitaxyDropHandlers } from "./OfficialEpitaxyDropZone";
import type { TranscriptEntry } from "./officialTranscriptParse";
import { OfficialQueuedMessageBar } from "./OfficialQueuedMessageBar";
import {
  capOfficialComposerFileAttachments,
  officialComposerFileAttachmentsFromFiles,
  officialComposerFileMentionPrefix,
  officialNativeFilePath,
  splitOfficialComposerDropFiles,
  type StagedComposerFileAttachment,
} from "./officialComposerFileAttachments";
import {
  previewAnnotationQueue,
  usePreviewAnnotationPendingCount,
} from "./previewAnnotationQueue";
import { resolveDraftPermissionMode, setDraftPermissionMode } from "../codeDraftComposerStore";
import type { PermissionMode } from "../../../adapters/desktopBridge";
import { residualQjSubmitDisabled } from "./officialQjComposerGate";
import { readComposerDraft, useOfficialComposerDraftPersist } from "../officialComposerDraftStore";
import {
  dispatchTiptapMeta,
  getMountedTiptapView,
  getUsableTiptapCommands,
} from "../officialTiptapReady";
import { OfficialSideChatOverlay } from "./OfficialSideChatOverlay";
import { officialSideChatStore } from "./officialSideChatStore";
import {
  getOfficialStagedPrComments,
  officialDiffAnnotationsApi,
  officialDiffAnnotationsStore,
} from "../diff/officialDiffAnnotationsStore";
import { prependOfficialStagedPrComments } from "../diff/officialDiffPrCommentResidual";
import {
  filterCoworkImageFiles,
  imageFilesFromClipboardData,
} from "../../cowork/composer/coworkComposerStagedImages";

/** Plain text → TipTap doc (same shape as OfficialCodeComposer). */
function tiptapDocFromPlainText(value: string) {
  if (!value) return { type: "doc", content: [] as Array<{ type: string; content?: Array<{ type: string; text: string }> }> };
  return {
    type: "doc",
    content: value.split("\n").map((line) => ({
      type: "paragraph",
      content: line ? [{ type: "text", text: line }] : [],
    })),
  };
}

/** Stable ladder identity so setEffortLevels does not thrash when content is equal. */
function seedComposerModel(session: SessionSummary | null, sessionId?: string | null) {
  const liveModel = sessionId
    ? officialCodeSessionStore.getState().buckets[sessionId]?.liveMeta?.model
    : undefined;
  const raw = session?.model ?? liveModel;
  if (typeof raw === "string" && raw.length > 0 && raw !== "<synthetic>") return raw;
  return "default";
}

function seedComposerPermissionMode(session: SessionSummary | null, sessionId?: string | null) {
  const bucket = sessionId ? officialCodeSessionStore.getState().buckets[sessionId] : undefined;
  const hostMode =
    (typeof session?.permissionMode === "string" && session.permissionMode.length > 0
      ? session.permissionMode
      : undefined)
    ?? (typeof bucket?.session?.permissionMode === "string" && bucket.session.permissionMode.length > 0
      ? bucket.session.permissionMode
      : undefined);
  const liveMode =
    typeof bucket?.liveMeta?.permissionMode === "string" && bucket.liveMeta.permissionMode.length > 0
      ? bucket.liveMeta.permissionMode
      : undefined;
  const seeded = hostMode ?? liveMode;
  if (typeof seeded === "string" && seeded.length > 0) return seeded;
  return resolveDraftPermissionMode({
    cwd: session?.cwd ?? bucket?.session?.cwd,
    preferOverride: true,
  });
}

function seedComposerEffortLadder(session: SessionSummary | null, sessionId?: string | null) {
  return cliEffortLevelsForModel(
    session?.model
    ?? (sessionId
      ? officialCodeSessionStore.getState().buckets[sessionId]?.liveMeta?.model
      : undefined),
  );
}

function sameEffortLevels(a: readonly string[] | null | undefined, b: readonly string[] | null | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Official Ye composer surface residual used by session tile:
 * attachAsContext / setComposerText / getText / focus for rewind + type-to-composer.
 */
export type OfficialComposerSurfaceApi = {
  attachAsContext: (text: string) => void;
  focus: () => void;
  getText: () => string;
  /** Official Qj insertFileMention / pendingFileMention. */
  insertFileMention: (path: string) => void;
  setComposerText: (text: string) => void;
  /** Official requestComposerAction("submit") — `_c` Enter+mod. */
  submit: () => void;
};

export function ExistingSessionComposer({
  agent,
  attachRef,
  bridge,
  composerApiRef,
  disabled,
  dropHandlersRef,
  isPanelActive = true,
  isResponding,
  onOpenDiff,
  onOpenPlan,
  onPermissionModeChange,
  onScrollToBottom,
  onCancelQueued,
  onEditQueued,
  onReorderQueued,
  onSteerQueued,
  steerHeadOnly = false,
  onStop,
  onSubmit,
  persistKey,
  promptSuggestion = null,
  queuedEntries,
  reload,
  session,
  sessionRef,
  showScrollButton,
}: {
  /**
   * Official vI `E` — persist `agent` onto `composer-draft:` (OYt).
   * Chip seed is wr()?.agent; do not invent a name here.
   */
  agent?: string;
  /** @deprecated prefer composerApiRef.attachAsContext — kept for attach-as-context only. */
  attachRef?: MutableRefObject<((text: string) => void) | null>;
  bridge: LocalSessionsBridge;
  /** Official Ye.current residual: setText / focus / getText for rewind + Esc Esc. */
  composerApiRef?: MutableRefObject<OfficialComposerSurfaceApi | null>;
  disabled: boolean;
  /**
   * Official Ek is the session column (`h-full min-w-0 flex flex-col`), not this shrink-0 composer.
   * Qj chrome publishes drop handlers; the tile mounts Ek.
   */
  dropHandlersRef?: MutableRefObject<OfficialEpitaxyDropHandlers | null>;
  /** Official Qj `v` isPanelActive — gates window Escape. Distinct from disabled. */
  isPanelActive?: boolean;
  /**
   * Official Qj `f` busy = H/Xke (pendingTurn && !endTurnSeen).
   * Distinct from Xb isResponding paint (H || spawning || ultrareview).
   */
  isResponding: boolean;
  onOpenDiff?: () => void;
  /** Official Wk onOpenPlan → setSidePane("plan"). */
  onOpenPlan?: () => void;
  /** Official Hb isQueued X — dropQueuedMessage / yt(e.id). */
  onCancelQueued?: (entryId: string) => void;
  /** Official D2 `a2` onEdit — Ke → xt(prompt) into composer. */
  onEditQueued?: (entryId: string) => void;
  /** Official cc432 `$o` — place activeId just after overId. */
  onReorderQueued?: (activeId: string, overId: string) => void;
  /** Official cc432 `_f` for local — `gf` / interrupt. Not promote or sendSteeredNow. */
  onSteerQueued?: (entryId: string) => void;
  /** Official `steerHeadOnly` — Send now stops the current response. */
  steerHeadOnly?: boolean;
  /** Official Wk onModeChange after plan accept (target permission mode). */
  onPermissionModeChange?: (mode: string) => void | Promise<void>;
  /** Official ge — Hb isQueued tail in composer column, not Fu. */
  queuedEntries?: TranscriptEntry[];
  onScrollToBottom: () => void;
  onStop?: () => void | Promise<void>;
  onSubmit: (text: string, input?: SendMessageInput) => Promise<void>;
  /** Official vI `draftPersistKey` — `epitaxy-${id}` / `epitaxy-pane-${id}` / `epitaxy-draft`. */
  persistKey?: string;
  /** Official Qj `C` from tm i_e — bucket.promptSuggestion. */
  promptSuggestion?: string | null;
  reload: (options?: { silent?: boolean }) => Promise<void>;
  session: SessionSummary | null;
  sessionRef: EpitaxySessionRef | null;
  showScrollButton: boolean;
}) {
  const sendStopText = useI18nText(COMPOSER_SEND_STOP_MESSAGES);
  const chatModeText = useI18nText(COMPOSER_CHAT_MODE_MESSAGES);
  const bashPillText = useI18nText(COMPOSER_BASH_PILL_MESSAGES);
  const plusMenuText = useI18nText(COMPOSER_PLUS_MENU_MESSAGES);
  const gitText = useI18nText(COMPOSER_GIT_MESSAGES);
  const fastModeText = useI18nText(COMPOSER_FAST_MODE_MESSAGES);
  const errors = useErrorsOptional();
  const hideDictation = useOfficialCodeComposerHideDictation();
  const sessionLoops = parseOfficialComposerLoops(session?.loops);
  const codeModelOptions = useCodeModelOptions();
  const allowedModelValues = useMemo(
    () => codeModelOptions.items.map((item) => item.value),
    [codeModelOptions.items],
  );
  const [text, setText] = useState(() => readComposerDraft(persistKey)?.text ?? "");
  const [isSubmitting, setSubmitting] = useState(false);
  /**
   * Residual jR model seed: keep host/live session model id as-is.
   * Do NOT normalize against empty bag on first paint — that mapped 3p ids (grok/kimi/…)
   * to "default" and the follow-up effect even wrote setModel("default") to host
   * (switch-back footer → Default). Residual never auto-setModel("default").
   */
  const [model, setModel] = useState(() => seedComposerModel(session, sessionRef?.id));
  /**
   * Residual Mode seed (`be(n.permissionMode)`):
   * 1. host session prop / bucket.session (openSession after start already filled this)
   * 2. liveMeta (user menu / system status)
   * 3. draft sticky (folder/landing) when meta not yet painted — same rn as Code home
   * Never invent bare "default" (询问权限) when draft already shows bypass/accept.
   */
  const [permissionMode, setPermissionMode] = useState(() => seedComposerPermissionMode(session, sessionRef?.id));
  const [effort, setEffort] = useState(() =>
    clampEffortToCatalog(
      session?.effort === "ultracode" ? catalogTopEffort(null) : session?.effort,
      seedComposerEffortLadder(session, sessionRef?.id),
    ),
  );
  /** Official yR session ultracode map — session-only; new chats start without it. */
  const [ultracode, setUltracode] = useState(() => session?.effort === "ultracode");
  /** Official c119 Re — optimistic Fast until session id changes / host D.fastMode. */
  const [fastModeLocal, setFastModeLocal] = useState<boolean | null>(null);
  /**
   * Official get_settings.applied (CLI 2.7.16+): per-model catalog ladder + Ultracode gate.
   * null/empty → buildOfficialEffortMenuItems keeps full residual ladder (5f75ff4);
   * never lock to a single stop (106e129 regression). Catalog present → filter only.
   */
  const [effortLevels, setEffortLevels] = useState<string[] | null>(() =>
    seedComposerEffortLadder(session, sessionRef?.id),
  );
  const [ultracodeOfferable, setUltracodeOfferable] = useState<boolean | null>(null);
  /**
   * Official cn.images residual — staged image attachments (max 5).
   * Preview Annotate drains qy.pending into this list (not immediate send).
   */
  const [stagedImages, setStagedImages] = useState<StagedComposerImage[]>([]);
  /** Official wn Map residual — filename → contextNote for preview-annotation. */
  const contextNotesRef = useRef(new Map<string, string>());
  const stagedImagesRef = useRef(stagedImages);
  stagedImagesRef.current = stagedImages;
  /** Stable ref for TipTap paste/drop — addImageFiles is declared after useEditor. */
  const addImageFilesRef = useRef<(files: File[]) => void>(() => undefined);
  const addFileAttachmentsRef = useRef<(files: File[]) => void>(() => undefined);
  const pendingAnnotationCount = usePreviewAnnotationPendingCount(sessionRef?.id);
  /**
   * Official jR `N`/`R(L)` lock: after user picks effort via X, local b/H win over
   * session meta T until session id changes. Prevents silent reload / stale
   * session_updated from snapping the Effort slider 2→3→2.
   */
  const effortLocalLockRef = useRef<string | null>(null);
  const [isConfigBusy, setConfigBusy] = useState(false);
  /**
   * Residual selector value: collapse only residual aliases when bag is ready.
   * Keep raw session model id when bag is empty or omits it — never paint "Default"
   * over a live 3p model (switch-back regression).
   */
  const selectedModel = useMemo(() => {
    if (!model || model === "default" || model === "opus-4") return "default";
    if (model === "sonnet-4") {
      return allowedModelValues.includes("sonnet") ? "sonnet" : "default";
    }
    if (allowedModelValues.length === 0) return model;
    if (allowedModelValues.includes(model)) return model;
    return model;
  }, [allowedModelValues, model]);
  const submitRef = useRef<() => Promise<void>>(async () => {});
  const clearComposerRef = useRef<() => void>(() => {});
  const tiptapEditorRef = useRef<Editor | null>(null);
  const slashMenuStateRef = useRef({ bridge, session, sessionRef });
  slashMenuStateRef.current = { bridge, session, sessionRef };
  const slashMenuComponent = useMemo(() => function EpitaxySlashCommandMenuRenderer(props: OfficialSlashCommandMenuProps) {
    const state = slashMenuStateRef.current;
    return <OfficialEpitaxySlashCommandMenu {...props} bridge={state.bridge} session={state.session} sessionRef={state.sessionRef} />;
  }, []);
  const mentionDropdownOpenRef = useRef(false);
  const pendingFileMentionsRef = useRef<string[]>([]);
  const getMentionEditor = useCallback(() => tiptapEditorRef.current, []);
  const sshMentions = officialSshConfigForMentions(session?.sshConfig, session?.cwd);
  const mentions = useOfficialComposerMentions({
    agentMentionsEnabled: false,
    bridge,
    fileMentionsEnabled: sessionRef?.type === "local" || Boolean(sshMentions),
    focusedCwd: sessionRef?.type === "local" && !sshMentions ? (session?.cwd ?? null) : null,
    getEditor: getMentionEditor,
    sshConfigForMentions: sshMentions,
  });
  mentionDropdownOpenRef.current = mentions.dropdownOpen;
  const mentionsRef = useRef(mentions);
  mentionsRef.current = mentions;
  const mentionGetProviders = useCallback(() => mentionsRef.current.providers, []);
  const mentionOnSelect = useCallback((id: string) => {
    mentionsRef.current.handleMentionSelect(id);
  }, []);
  const mentionOnStateChange = useCallback((state: Parameters<typeof mentions.handleStateChange>[0]) => {
    mentionsRef.current.handleStateChange(state);
  }, []);
  const bashModeRef = useRef(false);
  const respondingRef = useRef(isResponding);
  /**
   * Official c119 Qj: `q` — arm Escape→onStop once per busy cycle.
   * Reset when busy/isResponding clears so the next stream can be stopped again.
   */
  const stopOnceRef = useRef(false);
  /** Official Qj `B` isPanelActive — window Escape gated by panel, not !disabled. */
  const isPanelActiveRef = useRef(isPanelActive);
  /** Official Qj `H` onStop ref — product path is stopResponse (Wr markInterrupting + interrupt). */
  const stopResponseRef = useRef<() => void | Promise<void>>(async () => {});
  const isBashMode = text.trimStart().startsWith("!");
  // Official Qj: bash → shell placeholder; else chat. Ref-backed for RNt without remount.
  const placeholderRef = useRef(sendStopText.typeForCommands);
  placeholderRef.current = isBashMode ? sendStopText.enterAShellCommand : sendStopText.typeForCommands;
  const canStop = isResponding && Boolean(onStop || (sessionRef && (bridge.interrupt || bridge.stop)));
  const [stagedFiles, setStagedFiles] = useState<StagedComposerFileAttachment[]>(
    () => readComposerDraft(persistKey)?.files ?? [],
  );
  const stagedFilesRef = useRef(stagedFiles);
  stagedFilesRef.current = stagedFiles;
  // Official Qj is not keyed on sessionId. Product `key={sessionId}` remounted TipTap
  // with Xb/Fu (~350ms empty transcript). Keep the editor; seed Mode/model/effort here.
  // persistKey tracks official vI remount (`epitaxy-${id}` / `epitaxy-pane-${id}`).
  const composerSessionIdRef = useRef(sessionRef?.id);
  const composerPersistKeyRef = useRef(persistKey);
  if (composerSessionIdRef.current !== sessionRef?.id || composerPersistKeyRef.current !== persistKey) {
    composerSessionIdRef.current = sessionRef?.id;
    composerPersistKeyRef.current = persistKey;
    const ladder = seedComposerEffortLadder(session, sessionRef?.id);
    const restored = readComposerDraft(persistKey);
    setText(restored?.text ?? "");
    setSubmitting(false);
    setModel(seedComposerModel(session, sessionRef?.id));
    setPermissionMode(seedComposerPermissionMode(session, sessionRef?.id));
    setEffort(clampEffortToCatalog(
      session?.effort === "ultracode" ? catalogTopEffort(ladder) : session?.effort,
      ladder,
    ));
    setUltracode(session?.effort === "ultracode");
    setEffortLevels(ladder);
    setUltracodeOfferable(null);
    for (const image of stagedImagesRef.current) {
      if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
    }
    setStagedImages([]);
    setStagedFiles(restored?.files ?? []);
    setConfigBusy(false);
    effortLocalLockRef.current = null;
    contextNotesRef.current.clear();
  }
  const readyImageCount = stagedImages.filter((image) => image.status === "ready" && image.base64).length;
  // Residual Qj submitDisabled: cn.isProcessingImages || mn.isUploading || bi
  // Product: staged image status==="loading" ≡ isProcessingImages; remote mn N/A local-first.
  // bi is draft-only (showGitRequired) — existing shell never bi.
  const isProcessingImages = stagedImages.some((image) => image.status === "loading");
  const submitDisabled = residualQjSubmitDisabled({
    isProcessingImages,
    isRemoteUploading: false,
    gitRequiredBlocksSubmit: false,
  });
  const stagedPrCount = useStore(
    officialDiffAnnotationsStore,
    (state) => {
      if (!sessionRef?.id) return 0;
      let count = 0;
      for (const list of Object.values(state.annotationsBySession[sessionRef.id] ?? {})) {
        for (const item of list) {
          if (item.source === "pr") count += 1;
        }
      }
      return count;
    },
  );
  // Official Qj Te: has text/attachments && !disabled && !submitDisabled — busy does NOT block submit.
  // Mid-turn Enter/send → Gr noteQueuedSend + enqueue (pendingQueuedSends); button click while busy = Stop.
  // isSubmitting is only ultrareview/in-flight double-click guard (not residual disabled matrix).
  // Staged PR comments (`Hn`) also enable send — ic() prepends them on submit.
  const canSubmit =
    (text.trim().length > 0 || readyImageCount > 0 || stagedFiles.length > 0 || stagedPrCount > 0)
    && !disabled
    && !submitDisabled;
  // Official Qj `_e=!(!C||he||W||m)` — C=promptSuggestion he=hasText W=bash m=attachments.
  const hasPromptText = text.trim().length > 0;
  const hasComposerAttachments = readyImageCount > 0 || stagedFiles.length > 0;
  const showPromptSuggestion = Boolean(
    promptSuggestion
    && !hasPromptText
    && !isBashMode
    && !hasComposerAttachments,
  );
  // Official Qj `K.current=_e?C:void 0`.
  const acceptSuggestionRef = useRef<string | undefined>(undefined);
  acceptSuggestionRef.current = showPromptSuggestion ? (promptSuggestion ?? undefined) : undefined;

  /**
   * Official c119 Qj Escape residual (editor path):
   * slash/mention → no-op; defaultPrevented → no-op;
   * busy && !q → prevent + stopPropagation + arm q + onStop;
   * busy (already armed) → return;
   * bash → exit bash; else blur.
   * Returns true when ProseMirror should treat the key as handled.
   */
  const handleComposerEscapeKey = useCallback((event: KeyboardEvent, options?: { stopPropagation?: boolean }): boolean => {
    const slashStorage = (tiptapEditorRef.current?.storage as unknown as Record<string, unknown> | undefined)?.["slash-command-suggestion"] as { hasVisibleItems?: boolean; isActive?: boolean } | undefined;
    const hasSlashMenu = Boolean(slashStorage?.isActive && slashStorage?.hasVisibleItems);
    if (hasSlashMenu) return false;
    if (mentionDropdownOpenRef.current) return false;
    if (event.defaultPrevented) return false;
    if (respondingRef.current && !stopOnceRef.current) {
      event.preventDefault();
      if (options?.stopPropagation) event.stopPropagation();
      stopOnceRef.current = true;
      void stopResponseRef.current();
      return true;
    }
    if (respondingRef.current) return true;
    if (bashModeRef.current) {
      event.preventDefault();
      clearComposerRef.current();
      return true;
    }
    // Official: ve?.commands.blur() when not bash and not busy.
    try {
      getUsableTiptapCommands(tiptapEditorRef.current)?.blur();
    } catch {
      /* destroyed */
    }
    return false;
  }, []);

  const editor = useEditor({
    // Official vTt: immediatelyRender when document exists (Electron renderer).
    immediatelyRender: typeof document !== "undefined",
    content: tiptapDocFromPlainText(text),
    // Official c119 Qj: setEditable(!disabled) only. busy/isResponding → Stop, not lock typing.
    editable: !disabled,
    editorProps: {
      attributes: officialTiptapEditorAttributes({
        "aria-label": sendStopText.prompt,
        class: "tiptap select-text",
        enterkeyhint: "enter",
      }),
      // Host packaged app:// empty trailingBreak only (d5f261d).
      handleDOMEvents: {
        beforeinput: (view, event) => handleEmptyDocBeforeInput(view, event),
      },
      // Official Qj handleImagePaste: clipboard files ∩ Fy → un; others → addFileAttachments.
      handlePaste: (_view, event) => {
        const clipboardFiles = imageFilesFromClipboardData(event.clipboardData);
        const listed = Array.from(event.clipboardData?.files ?? []);
        const { images, other } = splitOfficialComposerDropFiles(
          clipboardFiles.length > 0 ? clipboardFiles : listed,
        );
        if (images.length === 0 && other.length === 0) return false;
        event.preventDefault();
        if (images.length > 0) addImageFilesRef.current(images);
        if (other.length > 0) addFileAttachmentsRef.current(other);
        return true;
      },
      // Official Qj / vTt: no handleDrop — Files bubble to Ek DropZone (c119 Ek).
      handleKeyDown: (_view, event) => {
        // Official Qj: Tab / ArrowRight on empty accepts K.current (promptSuggestion).
        const suggestion = acceptSuggestionRef.current;
        const ed = tiptapEditorRef.current;
        if (
          (event.key === "Tab" || event.key === "ArrowRight")
          && !event.shiftKey
          && !event.metaKey
          && !event.ctrlKey
          && !event.altKey
          && suggestion
          && ed?.isEmpty
        ) {
          event.preventDefault();
          event.stopPropagation();
          ed.chain().setContent(tiptapDocFromPlainText(suggestion), { emitUpdate: true }).focus("end").run();
          return true;
        }
        // Enter submit is handled in onKeyDownCapture (official wTt residual).
        // ProseMirror skips handleKeyDown while view.composing / keyCode 229.
        if (event.key === "Escape") {
          return handleComposerEscapeKey(event, { stopPropagation: true });
        }
        return false;
      },
    },
    onCreate: ({ editor }) => {
      tiptapEditorRef.current = editor;
    },
    onDestroy: () => {
      tiptapEditorRef.current = null;
    },
    extensions: [
      StarterKit.configure({
        blockquote: false,
        bulletList: false,
        code: false,
        // Official Qj vTt: disableDropCursor:!0 → MEt dropcursor:false (cd5a31703).
        dropcursor: false,
        heading: false,
        horizontalRule: false,
        listItem: false,
        orderedList: false,
      }),
      // Official index vTt RNt (= INt) — simple decorations, no TipTap 3.27 viewport.
      OfficialRNtPlaceholder.configure({
        emptyEditorClass: "is-editor-empty",
        emptyNodeClass: "is-empty",
        placeholder: () => placeholderRef.current,
        showOnlyCurrent: true,
        showOnlyWhenEditable: true,
      }),
      OfficialSkillChip,
      OfficialSlashCommandSuggestion.configure({ placement: "onpage", menuComponent: slashMenuComponent }),
      OfficialComposerMentionNode,
      ...(mentions.mentionsEnabled
        ? [
            OfficialComposerMentionExtension.configure({
              getProviders: mentionGetProviders,
              onSelect: mentionOnSelect,
              onStateChange: mentionOnStateChange,
            }),
          ]
        : []),
    ],
    onUpdate: ({ editor: nextEditor }) => {
      // Official TipTap getText() default blockSeparator is "\n\n" (paragraph breaks).
      // "\n" invents single-newline collapse → multi-paragraph short sends look glued.
      setText(nextEditor.getText());
    },
    shouldRerenderOnTransaction: false,
  }, [mentionGetProviders, mentionOnSelect, mentionOnStateChange, mentions.mentionsEnabled, slashMenuComponent]);

  useEffect(() => {
    if (!editor || !getMountedTiptapView(editor) || pendingFileMentionsRef.current.length === 0) return;
    const queued = pendingFileMentionsRef.current;
    pendingFileMentionsRef.current = [];
    for (const path of queued) officialInsertCcdFileMention(editor, path);
  }, [editor]);

  const insertFileMention = useCallback((path: string) => {
    const ed = tiptapEditorRef.current ?? editor;
    if (!ed || !getMountedTiptapView(ed)) {
      pendingFileMentionsRef.current.push(path);
      return;
    }
    officialInsertCcdFileMention(ed, path);
    setText(ed.getText());
  }, [editor]);

  /**
   * Official Pe / Ye.current?.focus after ka drop — not queueMicrotask after shelf layout.
   * TipTap focus("end") can scrollIntoView; pin caret with preventScroll first.
   */
  const focusComposerEnd = useCallback(() => {
    const ed = tiptapEditorRef.current ?? editor;
    const view = getMountedTiptapView(ed);
    if (!view || view.composing) return;
    const dom = view.dom as HTMLElement;
    if (document.activeElement === dom) return;
    if (typeof dom.focus === "function") {
      try {
        dom.focus({ preventScroll: true });
      } catch {
        dom.focus();
      }
    }
    try {
      getUsableTiptapCommands(ed)?.focus("end");
    } catch {
      /* destroyed */
    }
  }, [editor]);

  bashModeRef.current = isBashMode;
  respondingRef.current = isResponding;
  isPanelActiveRef.current = isPanelActive;

  // Official Ase residual: printable keys while focus is on chrome still insert into TipTap.
  // Official does not gate Ase on busy/isResponding — only disabled locks the editor.
  useOfficialTypeToComposer(
    useCallback((key: string) => {
      const ed = tiptapEditorRef.current ?? editor;
      const view = getMountedTiptapView(ed);
      if (!ed || disabled || !view || view.composing) return;
      try {
        ed.chain().insertContent(key).focus("end").run();
      } catch {
        /* HMR / destroyed view — official Ase no-ops when editor is gone */
      }
    }, [disabled, editor]),
    !disabled,
  );

  // Official Qj: q.current = false when busy clears.
  useEffect(() => {
    if (!isResponding) stopOnceRef.current = false;
  }, [isResponding]);

  // Official Qj window keydown (bubble, not capture): Escape → onStop when panel active + busy + !q.
  // Permission cards use capture+stopPropagation so they win when open (Ow/Wk/wk/Age).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (!isPanelActiveRef.current || !respondingRef.current || stopOnceRef.current) return;
      event.preventDefault();
      stopOnceRef.current = true;
      void stopResponseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    // Official c119: ve?.setEditable(!l)
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    const slashStorage = (editor?.storage as unknown as Record<string, unknown> | undefined)?.["slash-command-suggestion"] as { disabled?: boolean } | undefined;
    if (slashStorage) slashStorage.disabled = isBashMode;
  }, [editor, isBashMode]);

  // Bash/chat placeholder string change: nudge decorations (RNt reads placeholderRef).
  useEffect(() => {
    dispatchTiptapMeta(editor, "addToHistory", false);
  }, [editor, isBashMode]);

  // Official Qj keeps the same TipTap instance across A→B. Restore wr(persistKey).text
  // (or empty) instead of always wiping — product used to remount via key=sessionId.
  useLayoutEffect(() => {
    const commands = getUsableTiptapCommands(editor);
    if (!editor || !commands) return;
    const next = readComposerDraft(persistKey)?.text ?? "";
    if (!next) {
      if (!editor.isEmpty) commands.clearContent(true);
      return;
    }
    commands.setContent(tiptapDocFromPlainText(next), { emitUpdate: false });
  }, [editor, persistKey, sessionRef?.id]);

  // Official c119: Ye.current?.focus() once — never re-focus storm mid-IME.
  const sessionAutofocusedRef = useRef(false);
  useEffect(() => {
    if (disabled || sessionAutofocusedRef.current) return;
    if (!editor) return;
    let cancelled = false;
    const timers: number[] = [];
    const run = () => {
      if (cancelled) return;
      const view = getMountedTiptapView(editor);
      if (!view || view.composing) return;
      sessionAutofocusedRef.current = true;
      const dom = view.dom as HTMLElement;
      if (document.activeElement === dom) return;
      if (typeof dom.focus === "function") {
        try {
          dom.focus({ preventScroll: true });
        } catch {
          dom.focus();
        }
      }
      try {
        getUsableTiptapCommands(editor)?.focus("end");
      } catch {
        /* ignore */
      }
    };
    run();
    for (const ms of [50, 150, 400]) {
      timers.push(window.setTimeout(run, ms));
    }
    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
    };
  }, [disabled, editor]);

  useEffect(() => {
    // Residual: keep host/live model id. Only map to selector "default" when bag is
    // ready and the id is the residual default aliases — never invent default over a
    // real session model just because the bag list is empty or mid-load.
    const liveModel = sessionRef?.id
      ? officialCodeSessionStore.getState().buckets[sessionRef.id]?.liveMeta?.model
      : undefined;
    const hostModel =
      typeof session?.model === "string" && session.model.length > 0 && session.model !== "<synthetic>"
        ? session.model
        : undefined;
    const nextModel = hostModel ?? (typeof liveModel === "string" && liveModel.length > 0 && liveModel !== "<synthetic>" ? liveModel : undefined);
    if (nextModel) {
      if (codeModelOptions.ready && allowedModelValues.length > 0) {
        // In-list → keep; out-of-list still keep raw id for label (residual st/Fm path),
        // only collapse residual aliases (opus-4 / empty) via normalize.
        if (allowedModelValues.includes(nextModel) || nextModel === "default" || nextModel === "opus-4" || nextModel === "sonnet-4") {
          setModel(normalizeSelectorModelValue(nextModel, allowedModelValues));
        } else {
          setModel(nextModel);
        }
      } else {
        setModel(nextModel);
      }
    }
    // Host session Mode is authoritative when present (official be(n.permissionMode)).
    // When sparse session_updated / mid-load omits the field, keep liveMeta or current
    // pill — never invent "default" here (that wiped bypass after leave/return).
    const id = sessionRef?.id;
    const bucket = id ? officialCodeSessionStore.getState().buckets[id] : undefined;
    const liveMode =
      typeof bucket?.liveMeta?.permissionMode === "string" && bucket.liveMeta.permissionMode.length > 0
        ? bucket.liveMeta.permissionMode
        : undefined;
    const hostMode =
      typeof session?.permissionMode === "string" && session.permissionMode.length > 0
        ? session.permissionMode
        : (typeof bucket?.session?.permissionMode === "string" && bucket.session.permissionMode.length > 0
          ? bucket.session.permissionMode
          : undefined);
    const nextMode = hostMode ?? liveMode;
    if (typeof nextMode === "string" && nextMode.length > 0) {
      setPermissionMode(nextMode);
    }
    // Session switch with empty meta: do not invent "default"; leave local until host lands.
    // Official D = N!==L && T!=null ? T : b — while lock is this session, keep local effort.
    const sessionId = sessionRef?.id ?? null;
    if (sessionId && effortLocalLockRef.current === sessionId) {
      return;
    }
    if (session?.effort === "ultracode") {
      // Prefer catalog top when ladder already known; else residual normalize until probe.
      setEffort(clampEffortToCatalog(catalogTopEffort(effortLevels), effortLevels));
      setUltracode(true);
    } else if (session?.effort) {
      setEffort(clampEffortToCatalog(session.effort, effortLevels));
      setUltracode(false);
    }
    // Sparse session_updated without effort: keep local effort (do not invent medium).
  }, [allowedModelValues, codeModelOptions.ready, effortLevels, session?.effort, session?.model, session?.permissionMode, sessionRef?.id]);

  // New session id: drop official N lock so meta T can seed again.
  useEffect(() => {
    effortLocalLockRef.current = null;
  }, [sessionRef?.id]);

  /**
   * Official get_settings → applied (CLI 2.7.16+): pull runtime effort + per-model
   * catalog ladder (effortLevels) + Ultracode gate on session/model change and after
   * our own apply. effort applied syncs through host store → session_updated → the
   * session?.effort effect above; here we only lift the ladder/gate + reconcile
   * effort when there is no local lock (CLI is authoritative).
   *
   * Cold existing sessions often return effortLevels:null from getEffort (resume
   * probe miss) while the new-chat path uses getEffortCatalogDefaults and works.
   * Align: when session bag has no ladder, fall back to the same catalog probe as
   * EpitaxyHome — still CLI-sourced, never invent low…max.
   */
  useEffect(() => {
    const sessionId = sessionRef?.id;
    // Capture optional bridge methods — TS does not narrow object props into async closures.
    const getEffort = bridge.getEffort;
    const getEffortCatalogDefaults = bridge.getEffortCatalogDefaults;
    if (!sessionId || !getEffort) return;
    let cancelled = false;
    // Provisional ladder from the real model id (not selector "default" collapse).
    // Using selectedModel when it was wrongly "default" re-clamped effort on switch-back.
    const modelForCatalog =
      model && model !== "default" ? model : (session?.model && session.model !== "default" ? session.model : undefined);
    const provisional = cliEffortLevelsForModel(modelForCatalog);
    // Only replace ladder when content changes — identical provisional re-set caused
    // session-sync effect re-run + Effort chip remount (first-open footer jitter).
    setEffortLevels((prev) => (sameEffortLevels(prev, provisional) ? prev : provisional));
    if (effortLocalLockRef.current !== sessionId) {
      setEffort((prev) => clampEffortToCatalog(prev, provisional));
    }
    void (async () => {
      try {
        const applied = await getEffort(sessionId);
        if (cancelled || !applied || typeof applied === "string") return;
        let levels = applied.effortLevels ?? null;
        let ultracode = applied.ultracodeOfferable ?? null;
        if ((!levels || levels.length === 0) && getEffortCatalogDefaults) {
          const catalog = await getEffortCatalogDefaults(modelForCatalog).catch(() => null);
          if (cancelled) return;
          if (catalog && typeof catalog !== "string") {
            if (catalog.effortLevels && catalog.effortLevels.length > 0) {
              levels = catalog.effortLevels;
            }
            if (ultracode == null && catalog.ultracodeOfferable != null) {
              ultracode = catalog.ultracodeOfferable;
            }
          }
        }
        if (cancelled) return;
        // CLI wins; if still empty keep provisional (CLI catalog residual for model).
        const resolved =
          levels && levels.length > 0 ? levels : provisional;
        setEffortLevels((prev) => (sameEffortLevels(prev, resolved) ? prev : resolved));
        setUltracodeOfferable(ultracode);
        if (effortLocalLockRef.current === sessionId) return;
        // Prefer host session wire for Ultracode. CLI densable often returns catalog-top
        // (high) while product store keeps effort === "ultracode" — do not clear the flag.
        if (applied.effort === "ultracode" || session?.effort === "ultracode") {
          setEffort(clampEffortToCatalog(catalogTopEffort(resolved), resolved));
          setUltracode(true);
        } else if (applied.effort) {
          setEffort(clampEffortToCatalog(applied.effort, resolved));
          setUltracode(false);
        } else {
          setEffort((prev) => clampEffortToCatalog(prev, resolved));
        }
      } catch {
        // keep provisional model ladder — never invent residual 5-stop
      }
    })();
    return () => { cancelled = true; };
  }, [bridge, model, session?.effort, session?.model, sessionRef?.id]);

  // Residual: never auto bridge.setModel("default") when bag list omits a session id.
  // Display may still show Default only for residual aliases via labelFor/normalize.

  useEffect(() => {
    bashModeRef.current = isBashMode;
    respondingRef.current = isResponding;
    isPanelActiveRef.current = isPanelActive;
  }, [disabled, isBashMode, isPanelActive, isResponding]);

  useEffect(() => {
    const slashStorage = (editor?.storage as unknown as Record<string, unknown> | undefined)?.["slash-command-suggestion"] as { disabled?: boolean } | undefined;
    if (slashStorage) slashStorage.disabled = isBashMode;
  }, [editor, isBashMode]);

  useEffect(() => {
    // Official c119: ve?.setEditable(!l) — disabled prop only.
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  const clearComposer = useCallback(() => {
    getUsableTiptapCommands(editor)?.clearContent(true);
    setText("");
    for (const image of stagedImagesRef.current) {
      if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
    }
    setStagedImages([]);
    setStagedFiles([]);
    contextNotesRef.current.clear();
  }, [editor]);

  const removeStagedImage = useCallback((id: string) => {
    setStagedImages((prev) => {
      const hit = prev.find((item) => item.id === id);
      if (hit) {
        if (hit.previewUrl.startsWith("blob:")) URL.revokeObjectURL(hit.previewUrl);
        contextNotesRef.current.delete(hit.name);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  /**
   * Official un(File[]) residual — stage image Files (max 5; PNG/JPEG/GIF/WebP).
   */
  const addImageFiles = useCallback((files: File[]) => {
    const allowed = filterCoworkImageFiles(files);
    if (allowed.length === 0) return;
    setStagedImages((prev) => {
      const room = 5 - prev.length;
      if (room <= 0) return prev;
      const slice = allowed.slice(0, room);
      const loading: StagedComposerImage[] = slice.map((file) => ({
        id: crypto.randomUUID(),
        name: file.name || "image.png",
        previewUrl: URL.createObjectURL(file),
        status: "loading",
      }));
      // Async decode each file → ready base64
      slice.forEach((file, index) => {
        const id = loading[index]!.id;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === "string" ? reader.result : "";
          if (!dataUrl) {
            setStagedImages((cur) => cur.filter((item) => item.id !== id));
            return;
          }
          const payload = dataUrlToImagePayload(dataUrl, file.name || "image.png");
          setStagedImages((cur) =>
            cur.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: "ready",
                    base64: payload.base64,
                    mimeType: payload.mimeType,
                    // keep blob previewUrl for strip; dataUrl also fine
                  }
                : item,
            ),
          );
        };
        reader.onerror = () => {
          setStagedImages((cur) => {
            const hit = cur.find((item) => item.id === id);
            if (hit?.previewUrl.startsWith("blob:")) URL.revokeObjectURL(hit.previewUrl);
            return cur.filter((item) => item.id !== id);
          });
        };
        reader.readAsDataURL(file);
      });
      return [...prev, ...loading];
    });
    focusComposerEnd();
  }, [focusComposerEnd]);
  addImageFilesRef.current = addImageFiles;

  const addFileAttachments = useCallback((files: File[], isDirectory = false) => {
    const incoming = officialComposerFileAttachmentsFromFiles(
      isDirectory ? files : splitOfficialComposerDropFiles(files).other,
      session?.cwd,
      isDirectory,
    );
    if (incoming.length === 0) return;
    setStagedFiles((prev) => capOfficialComposerFileAttachments(prev, incoming));
    focusComposerEnd();
  }, [focusComposerEnd, session?.cwd]);
  addFileAttachmentsRef.current = addFileAttachments;

  const addDroppedFiles = useCallback((files: File[]) => {
    const { images, other } = splitOfficialComposerDropFiles(files);
    if (images.length > 0) addImageFiles(images);
    if (other.length > 0) addFileAttachments(other);
  }, [addFileAttachments, addImageFiles]);

  const removeStagedFile = useCallback((id: string) => {
    setStagedFiles((prev) => prev.filter((item) => item.id !== id));
  }, []);

  /**
   * Official yn residual: on real session switch, clear local staged strip + previous
   * session's qy pending. Do NOT clear the *current* session on mount — that races Mn
   * drain and drops preview-annotation chips pushed before/while composer mounts.
   * Declared BEFORE Mn drain so switch cleanup cannot wipe a same-commit drain into B.
   */
  const prevSessionIdRef = useRef<string | null>(null);
  useEffect(() => {
    const sessionId = sessionRef?.id ?? null;
    const prev = prevSessionIdRef.current;
    if (prev === sessionId) return;
    if (prev !== null) {
      // Sync ref immediately so same-commit Mn drain sees empty strip for the new session.
      for (const image of stagedImagesRef.current) {
        if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
      }
      stagedImagesRef.current = [];
      stagedFilesRef.current = [];
      setStagedImages([]);
      setStagedFiles([]);
      contextNotesRef.current.clear();
      previewAnnotationQueue.getState().clearSession(prev);
    }
    prevSessionIdRef.current = sessionId;
  }, [sessionRef?.id]);

  /**
   * Official Mn drain residual: qy.take → File → un(addImages); wn.set contextNote.
   * Must not race a mount-time clear of the *current* session queue (see prevSessionIdRef).
   */
  useEffect(() => {
    const sessionId = sessionRef?.id;
    if (!sessionId || pendingAnnotationCount === 0) return;
    const room = 5 - stagedImagesRef.current.length;
    if (room <= 0) return;
    const items = previewAnnotationQueue.getState().take(sessionId, room);
    if (items.length === 0) return;
    const next: StagedComposerImage[] = [];
    for (const item of items) {
      const payload = dataUrlToImagePayload(item.dataUrl, item.name || "preview-annotation.png");
      if (item.contextNote) contextNotesRef.current.set(payload.filename, item.contextNote);
      next.push({
        id: crypto.randomUUID(),
        name: payload.filename,
        previewUrl: payload.previewUrl,
        status: "ready",
        base64: payload.base64,
        mimeType: payload.mimeType,
      });
    }
    if (next.length > 0) {
      setStagedImages((prev) => [...prev, ...next].slice(0, 5));
      focusComposerEnd();
    }
  }, [focusComposerEnd, pendingAnnotationCount, sessionRef?.id]);

  const insertSlashCommand = useCallback(() => {
    if (!editor || !getMountedTiptapView(editor)) return;
    editor.chain().focus("start").insertContent("/").run();
  }, [editor]);

  /**
   * Official le (c119): insert quoted `> line` paragraphs at end + empty trailing para.
   * Does not replace existing composer text.
   */
  const attachTextAsContext = useCallback((value: string) => {
    const next = value.trim();
    if (!next || !editor || !getMountedTiptapView(editor)) return;
    const nodes = next.split("\n").map((line) => {
      const text = `> ${line}`;
      return {
        type: "paragraph" as const,
        content: text ? [{ type: "text" as const, text }] : [],
      };
    });
    nodes.push({ type: "paragraph", content: [] });
    editor.chain().focus("end").insertContent(nodes).run();
    setText(editor.getText());
  }, [editor]);

  /** Official setComposerText / xt — replace editor contents (rewind prefill). */
  const setComposerText = useCallback((value: string) => {
    const commands = getUsableTiptapCommands(editor);
    if (!editor || !commands) return;
    commands.setContent(tiptapDocFromPlainText(value), { emitUpdate: true });
    setText(editor.getText());
    focusComposerEnd();
  }, [editor, focusComposerEnd]);

  const getComposerText = useCallback(() => {
    if (!editor || editor.isDestroyed) return text;
    return editor.getText();
  }, [editor, text]);

  useOfficialComposerDraftPersist({
    agent,
    files: stagedFiles,
    getText: getComposerText,
    persistKey,
    text,
  });

  const focusComposer = useCallback(() => {
    focusComposerEnd();
  }, [focusComposerEnd]);

  const submit = useCallback(async () => {
    if (!canSubmit || isSubmitting) return;
    const trimmed = text.trim();
    // Official /btw: openWith(id, arg) and do NOT sendMessage. Before /ultrareview.
    const btwMatch = trimmed.match(/^\/btw\b\s*(.*)$/is);
    if (btwMatch && sessionRef?.type === "local") {
      officialSideChatStore.getState().openWith(sessionRef.id, btwMatch[1]?.trim() || undefined);
      clearComposer();
      return;
    }
    // Official Ms: /^\/ultrareview\b/ → fe.launchUltrareview, bs chrome while in flight.
    const ultraMatch = trimmed.match(/^\/ultrareview\b\s*(.*)$/is);
    if (ultraMatch && sessionRef?.type === "local" && bridge.launchUltrareview) {
      setSubmitting(true);
      setOfficialUltrareviewLaunching(sessionRef.id, true);
      try {
        const args = ultraMatch[1]?.trim() ?? "";
        const result = await bridge.launchUltrareview(sessionRef.id, args);
        const status = result && typeof result === "object" && "status" in result
          ? String((result as { status?: unknown }).status ?? "")
          : "";
        if (status === "error" || status === "blocked") {
          // Surface via normal send only if bridge rejects; clear chrome either way.
        }
        clearComposer();
      } catch {
        // Fall through: keep composer text on hard failure so user can retry.
      } finally {
        setOfficialUltrareviewLaunching(sessionRef.id, false);
        setSubmitting(false);
      }
      return;
    }
    if (ultraMatch && (!sessionRef || sessionRef.type !== "local" || !bridge.launchUltrareview)) {
      // Official: "/ultrareview is only available in a local Claude Code session."
      // Still clear slash and avoid sending as chat noise when bridge missing.
      clearComposer();
      return;
    }
    setSubmitting(true);
    try {
      // Official f(): contextNotes for staged image names prepended to textWithFiles.
      const ready = stagedImagesRef.current.filter(
        (image) => image.status === "ready" && image.base64,
      );
      const noteNames = new Set(ready.map((image) => image.name));
      const notes = Array.from(
        new Set(
          Array.from(contextNotesRef.current.entries())
            .filter(([name]) => noteNames.has(name))
            .map(([, note]) => note),
        ),
      ).join("\n\n");
      const fileMentionPrefix = officialComposerFileMentionPrefix(stagedFilesRef.current);
      const textWithNotes = notes ? `${notes}\n\n${trimmed}` : trimmed;
      const stagedPr = sessionRef?.id ? getOfficialStagedPrComments(sessionRef.id) : [];
      const textWithPr = prependOfficialStagedPrComments(stagedPr, textWithNotes);
      const textWithFiles = `${fileMentionPrefix}${textWithPr}`;
      // Official allows image-only send; still require non-empty combined payload.
      if (!textWithFiles.trim() && ready.length === 0) return;
      const images =
        ready.length > 0
          ? ready.map((image) => ({
              base64: image.base64!,
              mimeType: image.mimeType ?? "image/png",
              filename: image.name,
            }))
          : undefined;
      // Pass live Mode pill so host spawn matches UI even if session store lags.
      await onSubmit(textWithFiles.trim() || " ", {
        ...(images ? { images } : {}),
        permissionMode,
        ...(agent ? { agent } : {}),
      });
      if (sessionRef?.id && stagedPr.length > 0) {
        officialDiffAnnotationsApi.markPrCommentsSent(sessionRef.id, stagedPr);
        for (const comment of stagedPr) {
          officialDiffAnnotationsApi.removeAnnotation(sessionRef.id, comment.filePath, comment.id);
        }
      }
      clearComposer();
    } finally {
      setSubmitting(false);
    }
  }, [agent, bridge, canSubmit, clearComposer, isSubmitting, onSubmit, permissionMode, sessionRef, text]);

  useEffect(() => {
    submitRef.current = submit;
    clearComposerRef.current = clearComposer;
  }, [clearComposer, submit]);

  useEffect(() => {
    if (!attachRef) return undefined;
    attachRef.current = attachTextAsContext;
    return () => {
      if (attachRef.current === attachTextAsContext) attachRef.current = null;
    };
  }, [attachRef, attachTextAsContext]);

  useEffect(() => {
    if (!composerApiRef) return undefined;
    const api: OfficialComposerSurfaceApi = {
      attachAsContext: attachTextAsContext,
      focus: focusComposer,
      getText: getComposerText,
      insertFileMention,
      setComposerText,
      submit: () => {
        void submitRef.current();
      },
    };
    composerApiRef.current = api;
    return () => {
      if (composerApiRef.current === api) composerApiRef.current = null;
    };
  }, [attachTextAsContext, composerApiRef, focusComposer, getComposerText, insertFileMention, setComposerText]);

  const stopResponse = async () => {
    if (!sessionRef || !(bridge.interrupt || bridge.stop)) return;
    // Official Wr: onMutate markInterrupting, mutationFn transport.stop = interrupt.
    // Do not silent-reload; do not drop queuedMessages.
    await onStop?.();
    await (bridge.interrupt ?? bridge.stop)?.(sessionRef.id);
  };
  stopResponseRef.current = () => void stopResponse();

  const applyModel = async (nextModel: string) => {
    if (!sessionRef || nextModel === selectedModel) return;
    codeModelOptions.setStickyModelPreference(nextModel);
    setModel(nextModel);
    setConfigBusy(true);
    try {
      await bridge.setModel?.(sessionRef.id, nextModel);
      await reload({ silent: true });
    } finally {
      setConfigBusy(false);
    }
  };

  // Official c119 `t||Ie(null)` — drop optimistic Fast when the session changes.
  useEffect(() => {
    setFastModeLocal(null);
  }, [sessionRef?.id]);

  const fastModeOn = fastModeLocal ?? Boolean(session?.fastMode);
  const applyFastMode = useCallback((enabled: boolean) => {
    if (enabled === fastModeOn) return;
    setFastModeLocal(enabled);
    if (sessionRef?.type !== "local" || !sessionRef.id || !bridge.setFastMode) return;
    void Promise.resolve(bridge.setFastMode(sessionRef.id, enabled)).then((ok) => {
      if (ok) void reload({ silent: true });
    }).catch((error) => {
      errors?.addError(fastModeText.applyFailed, {
        error,
        errorContext: { tags: { source: "epitaxy_set_fast_mode" } },
        messageForLogging: "Fast mode couldn't be applied. You can try again.",
      });
    });
  }, [bridge, errors, fastModeOn, fastModeText.applyFailed, reload, sessionRef]);


  const applyPermissionMode = useCallback(async (nextMode: string) => {
    if (!sessionRef || nextMode === permissionMode) return;
    const previousMode = permissionMode;
    // Optimistic Mode pill (official ion); host may reject when active CLI turn fails set_permission_mode.
    setPermissionMode(nextMode);
    // User Mode menu is authoritative until CLI emits a newer system/status (Fke).
    // Mirror into liveMeta + session so leave/return and silent reload cannot snap to default.
    officialCodeSessionStore.getState().mergeLiveMeta(
      sessionRef.id,
      { permissionMode: nextMode },
      { mirrorPermissionMode: true },
    );
    setConfigBusy(true);
    try {
      const result = await bridge.setPermissionMode?.(sessionRef.id, nextMode);
      // Host returns null when live CLI control fails (CLI-first residual) — roll back pill.
      if (result == null) {
        setPermissionMode(previousMode);
        officialCodeSessionStore.getState().mergeLiveMeta(
          sessionRef.id,
          { permissionMode: previousMode },
          { mirrorPermissionMode: true },
        );
        return;
      }
      // Prefer host session when present; never force "default" if field absent.
      const applied =
        result && typeof (result as { permissionMode?: string }).permissionMode === "string"
          ? (result as { permissionMode: string }).permissionMode
          : nextMode;
      setPermissionMode(applied);
      // Official jn: also persist folder map (+ landing when !Sm) so Code home draft
      // keeps the Mode after leave/return — not only host session field.
      setDraftPermissionMode(applied as PermissionMode, {
        cwd: session?.cwd,
      });
      // Do not full silent reload just for Mode — reload can race sparse session meta
      // and briefly clear permissionMode → 询问权限. Host already emits permission_mode_changed.
    } catch {
      setPermissionMode(previousMode);
      officialCodeSessionStore.getState().mergeLiveMeta(
        sessionRef.id,
        { permissionMode: previousMode },
        { mirrorPermissionMode: true },
      );
    } finally {
      setConfigBusy(false);
    }
  }, [bridge, permissionMode, session?.cwd, sessionRef]);

  // Official Sm + EpitaxyPermissionModeModal: first bypass/auto selection confirms per workspace.
  const permissionModeConfirm = usePermissionModeConfirm(
    session?.cwd ?? null,
    (mode) => void applyPermissionMode(mode),
  );

  /**
   * Official jR `X(level, ultracode)`:
   *   R(L); k(e); H(t); V({level, ultracode})  — local state first, then async apply.
   * Wire "ultracode" for CLI --effort ultracode; else level id.
   * Do NOT let reload/session_updated overwrite local b while N===L.
   */
  const applyEffort = async (nextEffort: OfficialEffortLevel, nextUltracode: boolean) => {
    if (!sessionRef) return;
    if (nextEffort === effort && nextUltracode === ultracode) return;
    // Official R(L) + k(e) + H(t) — sync before any await so Ene h(null)+onSelect batches.
    effortLocalLockRef.current = sessionRef.id;
    setEffort(nextEffort);
    setUltracode(nextUltracode);
    // Official V success `a(..., {effort})` patchMeta — keep bucket session.effort aligned.
    const wireEffort = nextUltracode ? "ultracode" : nextEffort;
    officialCodeSessionStore.setState((state) => {
      const prev = state.buckets[sessionRef.id];
      if (!prev?.session || prev.session.effort === wireEffort) return state;
      return {
        ...state,
        buckets: {
          ...state.buckets,
          [sessionRef.id]: {
            ...prev,
            session: { ...prev.session, effort: wireEffort },
          },
        },
      };
    });
    // Official X/V: local state already drives Ene; async apply must NOT flip
    // modelPickerDisabled/isConfigBusy — that remounts stop dots (Image #31 flash)
    // via EffortControl disabled → stopTooltips tree swap.
    try {
      // Official V: E?.(L,t) / applyFlagSettings — UI already updated; no full reload.
      await bridge.setEffort?.(sessionRef.id, wireEffort);
    } catch {
      // Keep local effort selection; bridge errors surface via session status elsewhere.
    }
  };

  const addFolder = async () => {
    if (!sessionRef) return;
    const browse = desktopBridge.FileSystem.browseFolder;
    const folder = browse
      ? await browse(gitText.addFolderToSession)
      : (await desktopBridge.Preferences.getDirectoryPath?.(false))?.[0];
    if (!folder) return;
    setConfigBusy(true);
    try {
      await bridge.addFolderToSession?.(sessionRef.id, folder);
      await reload({ silent: true });
    } finally {
      setConfigBusy(false);
    }
  };

  const modelItems = codeModelOptions.items.map((option) => ({
    label: option.label,
    checked: option.value === selectedModel,
    onSelect: () => void applyModel(option.value),
  }));
  // Official Sn: Os.map then disabled bypass row (hint 9aM6b8EJG/) when pref off.
  const codePermissionModeOptions = useCodePermissionModeOptions();
  const permissionModeText = useI18nText(PERMISSION_MODE_MESSAGES);
  const effortLevelText = useI18nText(EFFORT_LEVEL_MESSAGES);
  const effortControlText = useI18nText(EFFORT_CONTROL_MESSAGES);
  const permissionItems = codePermissionModeOptions.map((option) => ({
    label: option.label,
    checked: option.value === permissionMode,
    disabled: option.disabled,
    hint: option.hint,
    onSelect: option.disabled ? undefined : () => permissionModeConfirm.select(option.value),
  }));
  const effortItems = buildOfficialEffortMenuItems({
    current: effort,
    ultracode,
    // Official $ gate: CLI 2.7.16+ ultracodeOfferable=false → hide the Ultracode stop
    // (model catalog / workflows latch off). null (not reported) → keep residual default on.
    showUltracode: Boolean(bridge.setEffort) && ultracodeOfferable !== false,
    effortLevels,
    labels: effortLevelText,
    model: selectedModel,
    onSelect: (level, nextUltracode) => void applyEffort(level, nextUltracode),
  });
  // Official c119 xs: effort extraSection still feeds Tne; Fast stays on Models (nonEffortSections).
  // ls = setFastMode present. Do not invent GrowthBook / org-admin / settings opt-in gates.
  const fastModeSectionVisible = Boolean(bridge.setFastMode);
  const fastModeDisabledReason = !fastModeSectionVisible
    ? null
    : sessionRef && sessionRef.type !== "local"
      ? fastModeText.disabledLocalOnly
      : officialFastModeModelSupported(selectedModel)
        ? null
        : fastModeText.disabledModel;
  const fastModeDisabled = fastModeDisabledReason != null;
  const modelExtraSections = [
    ...(bridge.setEffort
      ? [{ key: "effort", header: effortControlText.effort, items: effortItems }]
      : []),
    ...(fastModeSectionVisible
      ? [{
          key: "fastMode",
          header: fastModeText.header,
          items: [{
            disabled: fastModeDisabled,
            keepOpen: true,
            label: fastModeText.enable,
            onSelect: fastModeDisabled ? undefined : () => applyFastMode(!fastModeOn),
            tooltip: fastModeDisabledReason ?? fastModeText.hint,
            trailing: (
              <span inert>
                <OfficialSwitch
                  aria-hidden
                  checked={!fastModeDisabled && fastModeOn}
                  disabled={fastModeDisabled}
                  size="xs"
                  tabIndex={-1}
                />
              </span>
            ),
          }],
        }]
      : []),
  ];
  const plusMenuItems = [{ icon: "Folder", label: plusMenuText.addFolder, onSelect: () => void addFolder() }];

  const onFolderDropped = useCallback((folders: File[]) => {
    const first = folders[0];
    const abs = first ? officialNativeFilePath(first) : null;
    if (abs && sessionRef) {
      void (async () => {
        setConfigBusy(true);
        try {
          await bridge.addFolderToSession?.(sessionRef.id, abs);
          await reload({ silent: true });
        } finally {
          setConfigBusy(false);
        }
      })();
      return;
    }
    addFileAttachments(folders, true);
  }, [addFileAttachments, bridge, reload, sessionRef]);

  const onNonImageFilesDropped = useCallback((files: File[]) => {
    addFileAttachments(files);
  }, [addFileAttachments]);

  useLayoutEffect(() => {
    if (!dropHandlersRef) return;
    const handlers: OfficialEpitaxyDropHandlers = {
      onFilesDropped: addDroppedFiles,
      onFolderDropped,
      onNonImageFilesDropped,
    };
    dropHandlersRef.current = handlers;
    return () => {
      // Only clear if we still own the slot — HMR / Strict Mode must not
      // null a replacement composer's handlers.
      if (dropHandlersRef.current === handlers) dropHandlersRef.current = null;
    };
  }, [addDroppedFiles, dropHandlersRef, onFolderDropped, onNonImageFilesDropped]);

  return (
    <div className="epitaxy-chat-column epitaxy-chat-size relative shrink-0 flex flex-col gap-g5 [contain:layout]">
      <div className="relative h-0 -mb-[var(--g5)]">
        <OfficialSideChatOverlay bridge={bridge} sessionRef={sessionRef} />
      </div>
      <button
        aria-hidden={!showScrollButton}
        aria-label={sendStopText.scrollToBottom}
        className={`inline-flex items-center h-[24px] px-p3 rounded-r5 bg-fill-contained-default text-contained-default effect-contained-default hover:bg-fill-contained-hover hover:text-contained-hover cursor-default border-0 outline-none hide-focus-ring ring-focus absolute -top-[32px] left-1/2 -translate-x-1/2 z-[1] transition-opacity duration-150 ${showScrollButton ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={onScrollToBottom}
        tabIndex={showScrollButton ? 0 : -1}
        type="button"
      >
        <Icon name="ChevronDownSmall" size="s" />
      </button>
      {queuedEntries && queuedEntries.length > 0 ? (
        <OfficialQueuedMessageBar
          entries={queuedEntries}
          onCancel={onCancelQueued}
          onEdit={onEditQueued}
          onReorder={onReorderQueued}
          onSteer={onSteerQueued}
          steerHeadOnly={steerHeadOnly}
        />
      ) : null}
      <InlineToolPermissionApprovals
        bridge={bridge}
        onOpenPlan={onOpenPlan}
        onPermissionModeChange={onPermissionModeChange ?? ((mode) => void applyPermissionMode(mode))}
        sessionId={sessionRef?.id}
      />
      <OfficialEpitaxyBranchRows bridge={bridge} onOpenDiff={onOpenDiff} session={session} sessionRef={sessionRef} />
      <div
        className={`epitaxy-prompt relative isolate rounded-r7 transition-shadow duration-300 ${isBashMode ? "[&_.tiptap]:font-mono [&_.tiptap]:text-[length:var(--text-code)]" : ""}`}
      >
        <div className="absolute inset-0 -z-[1] rounded-[inherit] pointer-events-none bg-surface-prompt-blur effect-prompt-blur" data-surface="prompt" />
        {isBashMode ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-r7 shadow-[inset_0_0_0_1px_var(--extended-purple)]" /> : null}
        <span className="sr-only" role="status">{isBashMode ? chatModeText.bashMode : chatModeText.chatMode}</span>
        <div aria-hidden="true" className="grid min-w-0 transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none" style={{ gridTemplateRows: "0fr" }}><div className="min-h-0 overflow-hidden" /></div>
        <OfficialComposerStagedImages
          fileAttachments={stagedFiles}
          images={stagedImages}
          onRemove={removeStagedImage}
          onRemoveFile={removeStagedFile}
        />
        <div className="relative flex w-full">
          {isBashMode ? <span aria-hidden="true" title={bashPillText.runAsShellCommand} className="ml-[var(--p7)] mt-[13px] shrink-0 select-none self-start rounded-r2 bg-extended-purple px-p3 text-code text-[var(--core-black)]">bash</span> : null}
          {/*
            Official c119 Qj wa EditorContent className (exact residual):
              epitaxy-prompt-input … [&_.tiptap_p]:m-0
              + (_e ? "[&_.is-editor-empty]:before:!content-['']" : "")
              _e = !(!C||he||W||m).
              float-left/height:0 from residual base CSS, not Qj class invent.
          */}
          <div className="relative font-large min-w-0 flex-1">
          <EditorContent
            className={`epitaxy-prompt-input flex-1 min-w-0 [&_.tiptap]:min-h-[var(--h8)] [&_.tiptap]:max-h-[218px] [&_.tiptap]:overflow-y-auto [&_.tiptap]:outline-none [&_.tiptap]:border-0 [&_.tiptap]:py-[13px] [&_.tiptap]:pl-p7 [&_.tiptap]:pr-p3 [&_.tiptap_p]:m-0${showPromptSuggestion ? " [&_.is-editor-empty]:before:!content-['']" : " [&_.ProseMirror.is-editor-empty]:italic [&_.ProseMirror.is-editor-empty]:before:text-muted"}`}
            editor={editor}
            onKeyDownCapture={(event) => {
              const slashStorage = (editor?.storage as unknown as Record<string, unknown> | undefined)?.["slash-command-suggestion"] as { hasVisibleItems?: boolean; isActive?: boolean } | undefined;
              const hasSlashMenu = Boolean(slashStorage?.isActive && slashStorage?.hasVisibleItems);
              // Official Qj editor Escape: busy→onStop, bash exit, else blur (via handleComposerEscapeKey).
              if (event.key === "Escape") {
                handleComposerEscapeKey(event.nativeEvent, { stopPropagation: true });
                return;
              }
              // Official Qj: Enter + !shift + !alt + !nativeEvent.isComposing (no keyCode 229 invent).
              if (
                event.key !== "Enter"
                || event.shiftKey
                || event.altKey
                || event.nativeEvent.isComposing
                || hasSlashMenu
                || mentionDropdownOpenRef.current
              ) {
                return;
              }
              event.preventDefault();
              event.stopPropagation();
              // Official Qj: Enter always Ee while !disabled — busy mid-turn queues (not blocked).
              void submitRef.current();
            }}
          />
          {showPromptSuggestion ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 right-[var(--h8)] truncate pl-p7 pt-[13px] italic text-muted"
            >
              {promptSuggestion}
            </span>
          ) : null}
          </div>
          <div className="flex self-end p-p7 pl-p3">
            {/* Official Qj (c119): yd icon Stop | ReturnArrowCornerDownLeft; aria Stop | Send. */}
            <OfficialButton
              ariaLabel={canStop ? sendStopText.stop : sendStopText.send}
              disabled={!canStop && !canSubmit}
              icon={canStop ? "Stop" : "ReturnArrowCornerDownLeft"}
              onClick={() => void (canStop ? stopResponse() : submit())}
              tooltipShortcut={canStop ? "escape" : "enter"}
            />
          </div>
        </div>
      </div>
      {mentions.dropdownOpen && mentions.mentionState.position ? (
        <OfficialEpitaxyMentionDropdown
          isLoading={Boolean(mentions.mentionState.isLoading)}
          onClose={mentions.handleDropdownClose}
          onSelect={mentions.handleMentionSelect}
          options={mentions.mentionState.options}
          position={mentions.mentionState.position}
          selectedIndex={mentions.mentionState.selectedIndex}
        />
      ) : null}
      <OfficialComposerFooter
        bridge={bridge}
        // Official existing-session xk: onCoordinatorModeChange:void 0 (spawn-only toggle).
        // fastModeOn from D.fastMode; loops/dictation stay gated on bridge data (do not invent).
        coordinatorMode={false}
        fastModeOn={fastModeOn}
        hideDictation={hideDictation}
        isPanelActive={isPanelActive}
        loops={sessionLoops}
        modelExtraSections={modelExtraSections}
        modelItems={modelItems}
        modelLabel={codeModelOptions.labelFor(selectedModel)}
        modelPickerDisabled={disabled || isConfigBusy}
        onCoordinatorModeChange={undefined}
        permissionDanger={permissionMode === "bypassPermissions"}
        permissionItems={permissionItems}
        permissionLabel={permissionModeLabel(permissionMode, permissionModeText)}
        plusMenuItems={plusMenuItems}
        session={session}
        sessionRef={sessionRef}
        onAddFiles={addDroppedFiles}
        onInsertSlashCommand={insertSlashCommand}
        supportsFileAttachments
      />
      <EpitaxyPermissionModeModal
        mode={permissionModeConfirm.confirming}
        onCancel={permissionModeConfirm.cancel}
        onConfirm={permissionModeConfirm.confirm}
        workspace={permissionModeConfirm.workspace}
      />
    </div>
  );
}
