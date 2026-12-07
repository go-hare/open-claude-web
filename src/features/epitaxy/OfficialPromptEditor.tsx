import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { SessionSummary } from "../../adapters/desktopBridge";
import type { LocalSessionsBridge } from "../../adapters/desktopBridge/types";
import {
  imageFilesFromClipboardData,
} from "../cowork/composer/coworkComposerStagedImages";
import { OfficialRNtPlaceholder } from "../shared/officialRNtPlaceholder";
import { officialTiptapEditorAttributes } from "../shared/officialTiptapEditorAttributes";
import { handleEmptyDocBeforeInput } from "../shared/tiptapEmptyDocBeforeInput";
import { OfficialButton, type OfficialSessionRef } from "./OfficialEpitaxyComponents";
import { useI18nText } from "../../i18n/footerMenuMessages";
import { COMPOSER_BASH_PILL_MESSAGES, COMPOSER_CHAT_MODE_MESSAGES, COMPOSER_SEND_STOP_MESSAGES } from "./officialCodeChromeMessages";
import {
  OfficialComposerStagedImages,
  type StagedComposerImage,
} from "./session/OfficialComposerStagedImages";
import {
  splitOfficialComposerDropFiles,
  type StagedComposerFileAttachment,
} from "./session/officialComposerFileAttachments";
import { OfficialEpitaxySlashCommandMenu } from "./slash/OfficialEpitaxySlashCommandMenu";
import { OfficialSkillChip } from "./slash/OfficialSkillChip";
import { OfficialSlashCommandSuggestion } from "./slash/OfficialSlashCommandSuggestion";
import type { OfficialSlashCommandMenuProps } from "./slash/OfficialSlashTypes";
import {
  OfficialComposerMentionExtension,
  OfficialComposerMentionNode,
} from "./composer/OfficialComposerMentionExtension";
import { OfficialEpitaxyMentionDropdown } from "./composer/OfficialEpitaxyMentionDropdown";
import { useOfficialComposerMentions } from "./composer/useOfficialComposerMentions";
import { officialInsertCcdFileMention } from "./composer/officialComposerMentionSelect";
import type { OfficialSshConfigForMentions } from "./composer/officialComposerAgentMentions";
import {
  dispatchTiptapMeta,
  getMountedTiptapView,
  getUsableTiptapCommands,
  isTiptapEditorComposing,
} from "./officialTiptapReady";

export type OfficialPromptEditorHandle = {
  focus: () => void;
  /** Official aYt / c119 Ye residual — used by Ase type-to-composer. */
  getEditor: () => Editor | null;
  insertSlashCommand: () => void;
  /** Official Qj `insertFileMention` / je — ccd-files chip. */
  insertFileMention: (path: string) => void;
  /** Insert plain text at cursor and focus (Ase residual). */
  insertText: (text: string) => void;
  /** Official aYt setText / clear — imperative only, not continuous controlled value. */
  setText: (text: string) => void;
  clear: () => void;
};

type OfficialPromptEditorProps = {
  bridge: LocalSessionsBridge;
  /**
   * Residual H busy — Stop chrome only (existing-session isResponding).
   * Does NOT lock editable or Te send. Draft home create uses disabled (Ns), not busy Stop.
   */
  busy?: boolean;
  /**
   * Residual Qj disabled: "spawning"===Os || J || Ns>0 || Ga || xn
   * setEditable(!disabled) only.
   */
  disabled?: boolean;
  /**
   * Residual Qj submitDisabled: cn.isProcessingImages || mn.isUploading || bi
   * Blocks Te send only — does not setEditable(false).
   */
  submitDisabled?: boolean;
  onChange: (value: string) => void;
  onStop?: () => void;
  onSubmit: () => void;
  placeholder: string;
  session?: SessionSummary | null;
  sessionRef?: OfficialSessionRef | null;
  slashCwd?: string;
  /**
   * Parent mirror of prompt text (submit / draft restore).
   * Official Qj/vTt: tipTap owns the doc; parent is notified via onUpdate only.
   * Continuous value→setContent is NOT residual — only clear / external hydrate.
   */
  value: string;
  /**
   * Official Qj handleImagePaste / un(addImages) — parent owns cn.images strip.
   * TipTap paste/drop only stages when this callback is provided.
   */
  onAddImageFiles?: (files: File[]) => void;
  /** Official cn.addFileAttachments (local Ps). */
  onAddFileAttachments?: (files: File[]) => void;
  /** Official cn.images strip above the prompt (draft + existing share residual). */
  stagedImages?: StagedComposerImage[];
  stagedFileAttachments?: StagedComposerFileAttachment[];
  /**
   * Official Cv draft-only agent pill (`agent:"draft"===Os?E:void 0`).
   * Falsy hides. Existing-session Qj does not pass agent to Cv.
   */
  agent?: string | null;
  onRemoveAgent?: () => void;
  onRemoveStagedImage?: (id: string) => void;
  onRemoveStagedFile?: (id: string) => void;
  /**
   * Official Te `(he||m)` — ready staged images count as attachments so Send
   * stays enabled for image-only submits.
   */
  hasAttachments?: boolean;
  /**
   * Official Qj `C` promptSuggestion — `_e` ghost text when editor empty.
   */
  promptSuggestion?: string | null;
  /**
   * Official Qj `agentMentionsEnabled:"draft"===Os&&Us`.
   * Existing session / side chat stay false.
   */
  agentMentionsEnabled?: boolean;
  /** Official vm ccd-files. Side chat is not Qj — leave false. */
  fileMentionsEnabled?: boolean;
  /** Official local cwd for Le.setFocusedCwd. */
  mentionCwd?: string | null;
  /** Official Qj `sshConfigForMentions` / `$t`. */
  sshConfigForMentions?: OfficialSshConfigForMentions | null;
  /** Official Qj `onAgentMention:P` — setState for Cv draft agent. */
  onAgentMention?: (name: string) => void;
};

/**
 * Official residual:
 * - c11959232 Qj: EpitaxyComposer Prompt shell + wa EditorContent classes
 * - index vTt: tipTapEditorState + RNt Placeholder; onUpdate → text + hasText
 * - index aYt CodeTipTapEditor: setEditable(!disabled); setText imperative
 * - Qj `_e` absolute span is promptSuggestion (C) when empty / not bash / no attachments
 * - setEditable(!disabled) only; busy = Stop chrome; submitDisabled blocks Te
 *
 * Host packaged app:// only: handleEmptyDocBeforeInput (empty trailingBreak).
 */
export const OfficialPromptEditor = forwardRef<OfficialPromptEditorHandle, OfficialPromptEditorProps>(function OfficialPromptEditor({
  bridge,
  busy = false,
  disabled = false,
  submitDisabled = false,
  onChange,
  onStop,
  onSubmit,
  placeholder,
  session = null,
  sessionRef = null,
  slashCwd,
  value,
  onAddImageFiles,
  onAddFileAttachments,
  stagedImages = [],
  stagedFileAttachments = [],
  agent,
  onRemoveAgent,
  onRemoveStagedImage,
  onRemoveStagedFile,
  hasAttachments = false,
  promptSuggestion = null,
  agentMentionsEnabled = false,
  fileMentionsEnabled = false,
  mentionCwd = null,
  sshConfigForMentions = null,
  onAgentMention,
}, ref) {
  const sendStopText = useI18nText(COMPOSER_SEND_STOP_MESSAGES);
  const chatModeText = useI18nText(COMPOSER_CHAT_MODE_MESSAGES);
  const bashPillText = useI18nText(COMPOSER_BASH_PILL_MESSAGES);
  const editorRef = useRef<Editor | null>(null);
  const submitRef = useRef(onSubmit);
  const onStopRef = useRef(onStop);
  const busyRef = useRef(busy);
  const stopOnceRef = useRef(false);
  const disabledRef = useRef(disabled);
  // Residual z / Te block: disabled || submitDisabled — busy is NOT in Te gate.
  const submitBlockedRef = useRef(disabled || submitDisabled);
  const onChangeRef = useRef(onChange);
  /** Official Qj handleImagePaste → un(addImages); stable for TipTap editorProps. */
  const onAddImageFilesRef = useRef(onAddImageFiles);
  const onAddFileAttachmentsRef = useRef(onAddFileAttachments);
  const bashModeRef = useRef(false);
  const slashMenuStateRef = useRef({ bridge, session, sessionRef, slashCwd });
  const mentionDropdownOpenRef = useRef(false);
  const pendingFileMentionsRef = useRef<string[]>([]);
  /** Official vTt `g` / `x.current` — live placeholder string for RNt. */
  const placeholderRef = useRef(placeholder);
  /** Official vTt `k.current` — user has edited; block hydrate overwrite. */
  const userEditedRef = useRef(false);
  /** Pending setText before editor ready (aYt `z.current`). */
  const pendingTextRef = useRef<string | null>(null);
  /**
   * Last text we emitted / accepted from parent clear.
   * Used only to detect external clear (value → "") and initial hydrate — not every keystroke setContent.
   */
  const lastParentValueRef = useRef(value);

  // Official Qj `he`: has non-empty tipTap text (from onUpdate), not React placeholder.
  const [hasText, setHasText] = useState(() => value.trim().length > 0);
  const hasTextRef = useRef(hasText);

  const isBashMode = value.trimStart().startsWith("!");
  // Official Te = (he||m) && !disabled && !submitDisabled — busy does NOT block send.
  const canSubmit = (hasText || hasAttachments) && !disabled && !submitDisabled;
  // Official Qj `_e=!(!C||he||W||m)` — C=promptSuggestion he=hasText W=bash m=attachments.
  const showPromptSuggestion = Boolean(promptSuggestion && !hasText && !isBashMode && !hasAttachments);
  // Official Qj `K.current=_e?C:void 0`.
  const acceptSuggestionRef = useRef<string | undefined>(undefined);
  acceptSuggestionRef.current = showPromptSuggestion ? (promptSuggestion ?? undefined) : undefined;

  submitRef.current = onSubmit;
  onStopRef.current = onStop;
  busyRef.current = busy;
  disabledRef.current = disabled;
  submitBlockedRef.current = disabled || submitDisabled;
  onChangeRef.current = onChange;
  onAddImageFilesRef.current = onAddImageFiles;
  onAddFileAttachmentsRef.current = onAddFileAttachments;
  bashModeRef.current = isBashMode;
  slashMenuStateRef.current = { bridge, session, sessionRef, slashCwd };
  // Official: bash → "Enter a shell command"; else prop placeholder.
  placeholderRef.current = isBashMode ? sendStopText.enterAShellCommand : placeholder;
  hasTextRef.current = hasText;

  useEffect(() => {
    if (!busy) stopOnceRef.current = false;
  }, [busy]);

  /**
   * Official Qj editor Escape (c119 Ae): slash/mention skip; busy&&!q → prevent+stop+onStop;
   * still-busy after q → swallow; bash clear; else blur.
   */
  const handleQjKeyDown = (event: {
    altKey?: boolean;
    ctrlKey?: boolean;
    defaultPrevented: boolean;
    key: string;
    metaKey?: boolean;
    preventDefault: () => void;
    shiftKey?: boolean;
    stopPropagation: () => void;
  }) => {
    const suggestion = acceptSuggestionRef.current;
    const ed = editorRef.current;
    // Official Qj: Tab / ArrowRight on empty accepts K.current (`_e ? C`).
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
    return handleQjEscape(event);
  };

  const handleQjEscape = (event: {
    defaultPrevented: boolean;
    key: string;
    preventDefault: () => void;
    stopPropagation: () => void;
  }) => {
    const slashStorage = (editorRef.current?.storage as unknown as Record<string, unknown> | undefined)?.["slash-command-suggestion"] as { hasVisibleItems?: boolean; isActive?: boolean } | undefined;
    const hasSlashMenu = Boolean(slashStorage?.isActive && slashStorage?.hasVisibleItems);
    if (event.key !== "Escape") return false;
    if (hasSlashMenu) return false;
    if (mentionDropdownOpenRef.current) return false;
    if (event.defaultPrevented) return false;
    if (busyRef.current && !stopOnceRef.current) {
      event.preventDefault();
      event.stopPropagation();
      stopOnceRef.current = true;
      onStopRef.current?.();
      return true;
    }
    if (busyRef.current) return true;
    if (bashModeRef.current) {
      event.preventDefault();
      userEditedRef.current = false;
      hasTextRef.current = false;
      setHasText(false);
      lastParentValueRef.current = "";
      onChangeRef.current("");
      getUsableTiptapCommands(editorRef.current)?.clearContent(true);
      return true;
    }
    try {
      getUsableTiptapCommands(editorRef.current)?.blur();
    } catch {
      /* destroyed */
    }
    return false;
  };

  const getMentionEditor = useCallback(() => editorRef.current, []);
  const mentions = useOfficialComposerMentions({
    agentMentionsEnabled,
    bridge,
    fileMentionsEnabled,
    focusedCwd: mentionCwd,
    getEditor: getMentionEditor,
    onAgentMention,
    sshConfigForMentions,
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

  const slashMenuComponent = useMemo(() => function OfficialComposerSlashCommandMenuRenderer(props: OfficialSlashCommandMenuProps) {
    const state = slashMenuStateRef.current;
    const draftSession = state.session ?? (state.slashCwd ? {
      id: "__draft__",
      title: "Draft",
      createdAtMs: 0,
      updatedAt: "",
      updatedAtMs: 0,
      kind: "code",
      sessionKind: "code",
      cwd: state.slashCwd,
    } satisfies SessionSummary : null);
    const draftSessionRef = state.sessionRef ?? (state.slashCwd ? { id: "__draft__", type: "local" as const } : null);
    return <OfficialEpitaxySlashCommandMenu {...props} bridge={state.bridge} session={draftSession} sessionRef={draftSessionRef} />;
  }, []);

  const applyPlainText = (editor: Editor, text: string): boolean => {
    const commands = getUsableTiptapCommands(editor);
    if (!commands) return false;
    if (!text) {
      commands.clearContent(false);
      return true;
    }
    commands.setContent(tiptapDocFromPlainText(text), { emitUpdate: false });
    return true;
  };

  const editor = useEditor({
    // Official vTt: immediatelyRender: typeof document !== "undefined" (browser/Electron = true).
    // false leaves a non-editable empty ProseMirror shell for a frame → placeholder flash.
    immediatelyRender: typeof document !== "undefined",
    content: tiptapDocFromPlainText(value || ""),
    // Official c119 Qj / aYt: setEditable(!disabled) only.
    editable: !disabled,
    editorProps: {
      attributes: officialTiptapEditorAttributes({
        "aria-label": sendStopText.prompt,
        // epitaxy-root is select-none; contenteditable must opt back into text selection.
        class: "tiptap select-text",
        enterkeyhint: "enter",
      }),
      // Host packaged app:// empty trailingBreak only (d5f261d) — not UI residual invent.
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
        const handledImages = images.length > 0 && Boolean(onAddImageFilesRef.current);
        const handledFiles = other.length > 0 && Boolean(onAddFileAttachmentsRef.current);
        if (!handledImages && !handledFiles) return false;
        event.preventDefault();
        if (handledImages) onAddImageFilesRef.current?.(images);
        if (handledFiles) onAddFileAttachmentsRef.current?.(other);
        return true;
      },
      // Official Qj / vTt: no handleDrop — Files bubble to Ek DropZone (c119 Ek).
      handleKeyDown: (_view, event) => handleQjKeyDown(event),
    },
    extensions: [
      StarterKit.configure({
        blockquote: false,
        bulletList: false,
        code: false,
        // Official Qj vTt: disableDropCursor:!0 → MEt dropcursor:false (cd5a31703).
        // Default TipTap dropCursor paints a full-width black line on file dragover.
        dropcursor: false,
        heading: false,
        horizontalRule: false,
        listItem: false,
        orderedList: false,
      }),
      // Official index vTt RNt (= INt) — simple decorations, NO TipTap 3.27 viewport plugin.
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
    onCreate: ({ editor: created }) => {
      editorRef.current = created;
    },
    onDestroy: () => {
      editorRef.current = null;
    },
    shouldRerenderOnTransaction: false,
    onUpdate: ({ editor: updated }) => {
      // Official vTt: k.current = true; setTipTapEditorState(json); Qj: he from trim.
      userEditedRef.current = true;
      // Residual TipTap getText() default blockSeparator is "\n\n" — do not invent "\n" collapse.
      const next = updated.getText();
      const nextHas = next.trim().length > 0;
      if (nextHas !== hasTextRef.current) {
        hasTextRef.current = nextHas;
        setHasText(nextHas);
      }
      lastParentValueRef.current = next;
      onChangeRef.current(next);
    },
  }, [mentionGetProviders, mentionOnSelect, mentionOnStateChange, mentions.mentionsEnabled, slashMenuComponent]);

  useEffect(() => {
    if (!editor || !getMountedTiptapView(editor) || pendingFileMentionsRef.current.length === 0) return;
    const queued = pendingFileMentionsRef.current;
    pendingFileMentionsRef.current = [];
    for (const path of queued) officialInsertCcdFileMention(editor, path);
  }, [editor]);

  useImperativeHandle(ref, () => ({
    focus: () => {
      const ed = editor ?? editorRef.current;
      const view = getMountedTiptapView(ed);
      // Official Pe / aYt O: focus end — never thrash mid-composition.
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
    },
    getEditor: () => {
      const ed = editor ?? editorRef.current;
      if (!ed || !getMountedTiptapView(ed)) return null;
      return ed;
    },
    insertSlashCommand: () => {
      const ed = editor ?? editorRef.current;
      if (!ed || !getMountedTiptapView(ed)) return;
      try {
        ed.chain().focus("start").insertContent("/").run();
      } catch {
        /* destroyed */
      }
    },
    insertFileMention: (path: string) => {
      const ed = editor ?? editorRef.current;
      if (!ed || !getMountedTiptapView(ed)) {
        pendingFileMentionsRef.current.push(path);
        return;
      }
      officialInsertCcdFileMention(ed, path);
    },
    insertText: (text: string) => {
      const ed = editor ?? editorRef.current;
      const view = getMountedTiptapView(ed);
      if (!ed || !text || !view || view.composing) return;
      try {
        ed.chain().insertContent(text).focus("end").run();
      } catch {
        /* destroyed */
      }
    },
    setText: (text: string) => {
      const ed = editor ?? editorRef.current;
      if (!ed || !getUsableTiptapCommands(ed)) {
        pendingTextRef.current = text;
        return;
      }
      pendingTextRef.current = null;
      userEditedRef.current = false;
      applyPlainText(ed, text);
      const nextHas = text.trim().length > 0;
      hasTextRef.current = nextHas;
      setHasText(nextHas);
      lastParentValueRef.current = text;
    },
    clear: () => {
      const ed = editor ?? editorRef.current;
      pendingTextRef.current = null;
      userEditedRef.current = false;
      getUsableTiptapCommands(ed)?.clearContent(false);
      hasTextRef.current = false;
      setHasText(false);
      lastParentValueRef.current = "";
    },
  }), [editor]);

  useEffect(() => {
    // Official c119: ve?.setEditable(!l)
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    const slashStorage = (editor?.storage as unknown as Record<string, unknown> | undefined)?.["slash-command-suggestion"] as { disabled?: boolean } | undefined;
    if (slashStorage) slashStorage.disabled = isBashMode;
  }, [editor, isBashMode]);

  // Official vTt: g.current = a; dispatch placeholderUpdate meta (not full setContent).
  useEffect(() => {
    if (isTiptapEditorComposing(editor)) return;
    dispatchTiptapMeta(editor, "placeholderUpdate", true);
  }, [editor, isBashMode, placeholder]);

  // Official aYt: pending setText once editor mounts.
  useEffect(() => {
    if (!editor || pendingTextRef.current === null) return;
    if (!getUsableTiptapCommands(editor)) return;
    const text = pendingTextRef.current;
    pendingTextRef.current = null;
    userEditedRef.current = false;
    applyPlainText(editor, text);
    const nextHas = text.trim().length > 0;
    hasTextRef.current = nextHas;
    setHasText(nextHas);
    lastParentValueRef.current = text;
  }, [editor]);

  /**
   * Official residual: tipTap owns doc after first edit (vTt k.current).
   * Parent `value` only:
   *  - clear after submit (value → "")
   *  - hydrate before userEdited (draft restore)
   * Never setContent on every keystroke (that is product invent and IME-hostile).
   */
  useEffect(() => {
    const commands = getUsableTiptapCommands(editor);
    if (!editor || !commands) return;
    if (value === lastParentValueRef.current) return;
    if (isTiptapEditorComposing(editor)) return;

    // Clear after send / Escape handled parent-side.
    if (value === "") {
      if (!editor.isEmpty) commands.clearContent(false);
      userEditedRef.current = false;
      hasTextRef.current = false;
      setHasText(false);
      lastParentValueRef.current = "";
      return;
    }

    // Hydrate only before first user edit into empty editor (official vTt).
    if (userEditedRef.current) {
      lastParentValueRef.current = value;
      return;
    }
    if (!editor.isEmpty) {
      lastParentValueRef.current = value;
      return;
    }
    applyPlainText(editor, value);
    const nextHas = value.trim().length > 0;
    hasTextRef.current = nextHas;
    setHasText(nextHas);
    lastParentValueRef.current = value;
  }, [editor, value]);

  return (
    <>
    <div
      className={`epitaxy-prompt relative isolate rounded-r7 transition-shadow duration-300 ${isBashMode ? "[&_.tiptap]:font-mono [&_.tiptap]:text-[length:var(--text-code)]" : ""}`}
    >
      <div className="absolute inset-0 -z-[1] rounded-[inherit] pointer-events-none bg-surface-prompt-blur effect-prompt-blur" data-surface="prompt" />
      {isBashMode ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-r7 shadow-[inset_0_0_0_1px_var(--extended-purple)]" /> : null}
      <span className="sr-only" role="status">{isBashMode ? chatModeText.bashMode : chatModeText.chatMode}</span>
      <div aria-hidden="true" className="grid min-w-0 transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none" style={{ gridTemplateRows: "0fr" }}>
        <div className="min-h-0 overflow-hidden" />
      </div>
      {onRemoveStagedImage || onRemoveStagedFile || agent ? (
        <OfficialComposerStagedImages
          agent={agent}
          fileAttachments={stagedFileAttachments}
          images={stagedImages}
          onRemove={onRemoveStagedImage ?? (() => {})}
          onRemoveAgent={onRemoveAgent}
          onRemoveFile={onRemoveStagedFile}
        />
      ) : null}
      <div className="relative flex w-full">
        {isBashMode ? <span aria-hidden="true" title={bashPillText.runAsShellCommand} className="ml-[var(--p7)] mt-[13px] shrink-0 select-none self-start rounded-r2 bg-extended-purple px-p3 text-code text-[var(--core-black)]">bash</span> : null}
        {/*
          Official shared-9 ChatComposer: wrapper `relative font-large`;
          empty `[&_.ProseMirror.is-editor-empty]:italic [&_.ProseMirror.is-editor-empty]:before:text-muted`.
          Qj wa keeps epitaxy-prompt-input + tiptap min-h; not c119 `text-heading text-t9`.
        */}
        <div className="relative font-large min-w-0 flex-1">
        <EditorContent
          className={`epitaxy-prompt-input flex-1 min-w-0 [&_.tiptap]:min-h-[var(--h8)] [&_.tiptap]:max-h-[218px] [&_.tiptap]:overflow-y-auto [&_.tiptap]:outline-none [&_.tiptap]:border-0 [&_.tiptap]:py-[13px] [&_.tiptap]:pl-p7 [&_.tiptap]:pr-p3 [&_.tiptap_p]:m-0${showPromptSuggestion ? " [&_.is-editor-empty]:before:!content-['']" : " [&_.ProseMirror.is-editor-empty]:italic [&_.ProseMirror.is-editor-empty]:before:text-muted"}`}
          editor={editor}
          onKeyDownCapture={(event) => {
            if (handleQjKeyDown(event)) return;
            const slashStorage = (editor?.storage as unknown as Record<string, unknown> | undefined)?.["slash-command-suggestion"] as { hasVisibleItems?: boolean; isActive?: boolean } | undefined;
            const hasSlashMenu = Boolean(slashStorage?.isActive && slashStorage?.hasVisibleItems);
            // Official Qj: Enter + !shift + !alt + !nativeEvent.isComposing (no keyCode 229 invent).
            // Mention Hj open (de.current) also swallows Enter — Ljt onSelect, not submit.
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
            if (!submitBlockedRef.current) submitRef.current();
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
          <OfficialButton
            ariaLabel={busy ? sendStopText.stop : sendStopText.send}
            disabled={!busy && !canSubmit}
            icon={busy ? "Stop" : "ReturnArrowCornerDownLeft"}
            onClick={() => (busy ? onStop?.() : onSubmit())}
            tooltipShortcut={busy ? "escape" : "enter"}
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
    </>
  );
});

function tiptapDocFromPlainText(value: string) {
  const lines = value.split("\n");
  return {
    type: "doc",
    content: (lines.length ? lines : [""]).map((line) => ({
      type: "paragraph",
      content: line ? [{ type: "text", text: line }] : undefined,
    })),
  };
}
