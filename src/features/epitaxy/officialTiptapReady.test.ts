import type { Editor } from "@tiptap/core";
import { describe, expect, it, vi } from "vitest";
import {
  dispatchTiptapMeta,
  getMountedTiptapView,
  getUsableTiptapCommands,
  isTiptapEditorComposing,
} from "./officialTiptapReady";

function createThrowingViewEditor(): Editor {
  const editor = {
    isDestroyed: false,
    get view() {
      throw new Error(
        "[tiptap error]: The editor view is not available. Cannot access view['dom']. The editor may not be mounted yet.",
      );
    },
  };
  return editor as unknown as Editor;
}

describe("officialTiptapReady", () => {
  describe("getMountedTiptapView", () => {
    it("returns null without throwing when editor is nullish or destroyed", () => {
      expect(getMountedTiptapView(null)).toBeNull();
      expect(getMountedTiptapView(undefined)).toBeNull();

      const destroyedViewGetter = vi.fn();
      const destroyedEditor = {
        isDestroyed: true,
        get view() {
          destroyedViewGetter();
          throw new Error("should not access view on destroyed editor");
        },
      } as unknown as Editor;

      expect(getMountedTiptapView(destroyedEditor)).toBeNull();
      expect(destroyedViewGetter).not.toHaveBeenCalled();
    });

    it("returns null without throwing when editor.view getter throws TipTap unmounted error", () => {
      expect(getMountedTiptapView(createThrowingViewEditor())).toBeNull();
    });

    it("returns null when view is destroyed or view.dom throws or is missing", () => {
      const destroyedViewEditor = {
        isDestroyed: false,
        view: {
          isDestroyed: true,
          dom: {},
        },
      } as unknown as Editor;
      expect(getMountedTiptapView(destroyedViewEditor)).toBeNull();

      const throwingDomEditor = {
        isDestroyed: false,
        view: {
          isDestroyed: false,
          get dom() {
            throw new Error(
              "[tiptap error]: The editor view is not available. Cannot access view['dom'].",
            );
          },
        },
      } as unknown as Editor;
      expect(getMountedTiptapView(throwingDomEditor)).toBeNull();

      const missingDomEditor = {
        isDestroyed: false,
        view: {
          isDestroyed: false,
          dom: null,
        },
      } as unknown as Editor;
      expect(getMountedTiptapView(missingDomEditor)).toBeNull();
    });

    it("returns the mounted view when editor and view are live with dom", () => {
      const dom = { focus: vi.fn() };
      const view = { isDestroyed: false, dom, composing: false };
      const editor = { isDestroyed: false, view } as unknown as Editor;

      expect(getMountedTiptapView(editor)).toBe(view);
    });
  });

  describe("getUsableTiptapCommands", () => {
    it("returns null without throwing when editor is nullish, destroyed, or commandManager is null", () => {
      expect(getUsableTiptapCommands(null)).toBeNull();
      expect(getUsableTiptapCommands(undefined)).toBeNull();

      const destroyedEditor = {
        isDestroyed: true,
        commands: { clearContent: vi.fn() },
      } as unknown as Editor;
      expect(getUsableTiptapCommands(destroyedEditor)).toBeNull();

      const brokenCommandsEditor = {
        isDestroyed: false,
        get commands() {
          throw new TypeError("Cannot read properties of null (reading 'commands')");
        },
      } as unknown as Editor;
      expect(getUsableTiptapCommands(brokenCommandsEditor)).toBeNull();
    });

    it("returns commands when editor is live and commands are accessible", () => {
      const commands = { clearContent: vi.fn(), setContent: vi.fn(), focus: vi.fn() };
      const editor = { isDestroyed: false, commands } as unknown as Editor;

      expect(getUsableTiptapCommands(editor)).toBe(commands);
    });
  });

  describe("isTiptapEditorComposing", () => {
    it("returns false without throwing when unmounted and mirrors view.composing when mounted", () => {
      expect(isTiptapEditorComposing(createThrowingViewEditor())).toBe(false);

      const composingEditor = {
        isDestroyed: false,
        view: { isDestroyed: false, dom: {}, composing: true },
      } as unknown as Editor;
      expect(isTiptapEditorComposing(composingEditor)).toBe(true);

      const idleEditor = {
        isDestroyed: false,
        view: { isDestroyed: false, dom: {}, composing: false },
      } as unknown as Editor;
      expect(isTiptapEditorComposing(idleEditor)).toBe(false);
    });
  });

  describe("dispatchTiptapMeta", () => {
    it("dispatches transaction meta and returns true when mounted", () => {
      const tr = {
        setMeta: vi.fn().mockReturnThis(),
      };
      const dispatch = vi.fn();
      const editor = {
        isDestroyed: false,
        state: { tr },
        view: {
          isDestroyed: false,
          dom: {},
          dispatch,
        },
      } as unknown as Editor;

      expect(dispatchTiptapMeta(editor, "placeholderUpdate", true)).toBe(true);
      expect(tr.setMeta).toHaveBeenCalledWith("placeholderUpdate", true);
      expect(dispatch).toHaveBeenCalledWith(tr);
    });

    it("returns false without throwing when editor is unmounted, destroyed, or dispatch fails", () => {
      expect(dispatchTiptapMeta(null, "addToHistory", false)).toBe(false);
      expect(dispatchTiptapMeta(createThrowingViewEditor(), "placeholderUpdate", true)).toBe(false);

      const destroyedEditor = {
        isDestroyed: true,
        state: { tr: { setMeta: vi.fn() } },
        view: { isDestroyed: false, dom: {}, dispatch: vi.fn() },
      } as unknown as Editor;
      expect(dispatchTiptapMeta(destroyedEditor, "addToHistory", false)).toBe(false);

      const throwingDispatchEditor = {
        isDestroyed: false,
        state: { tr: { setMeta: vi.fn().mockReturnThis() } },
        view: {
          isDestroyed: false,
          dom: {},
          dispatch: vi.fn(() => {
            throw new Error("view detached");
          }),
        },
      } as unknown as Editor;
      expect(dispatchTiptapMeta(throwingDispatchEditor, "addToHistory", false)).toBe(false);
    });
  });
});
