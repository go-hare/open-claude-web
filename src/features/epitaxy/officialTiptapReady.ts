import type { Editor } from "@tiptap/core";

export function getMountedTiptapView(editor: Editor | null | undefined): Editor["view"] | null {
  if (!editor || editor.isDestroyed) return null;
  try {
    const view = editor.view;
    if (!view || view.isDestroyed) return null;
    const dom = view.dom;
    return dom ? view : null;
  } catch {
    return null;
  }
}

export function getUsableTiptapCommands(editor: Editor | null | undefined): Editor["commands"] | null {
  if (!editor || editor.isDestroyed) return null;
  try {
    return editor.commands ?? null;
  } catch {
    return null;
  }
}

export function isTiptapEditorComposing(editor: Editor | null | undefined): boolean {
  return Boolean(getMountedTiptapView(editor)?.composing);
}

export function dispatchTiptapMeta(
  editor: Editor | null | undefined,
  key: string,
  value: unknown,
): boolean {
  if (!editor) return false;
  const view = getMountedTiptapView(editor);
  if (!view) return false;
  try {
    view.dispatch(editor.state.tr.setMeta(key, value));
    return true;
  } catch {
    return false;
  }
}
