import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const nm = (...parts: string[]) => path.resolve(rootDir, "node_modules", ...parts);

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5176,
  },
  // TipTap + @tiptap/pm pull nested prosemirror-* copies; dual model instances
  // break Fragment.from ("multiple versions of prosemirror-model were loaded").
  resolve: {
    dedupe: [
      "prosemirror-model",
      "prosemirror-state",
      "prosemirror-view",
      "prosemirror-transform",
      "prosemirror-commands",
      "prosemirror-keymap",
      "@tiptap/core",
      "@tiptap/pm",
    ],
    alias: {
      "prosemirror-model": nm("prosemirror-model"),
      "prosemirror-state": nm("prosemirror-state"),
      "prosemirror-view": nm("prosemirror-view"),
      "prosemirror-transform": nm("prosemirror-transform"),
      "prosemirror-commands": nm("prosemirror-commands"),
      "prosemirror-keymap": nm("prosemirror-keymap"),
    },
  },
  // Newly installed markdown packages must be prebundled; without this Electron
  // can hit 504 Outdated Optimize Dep and white-screen after npm install.
  optimizeDeps: {
    include: [
      "react-markdown",
      "remark-gfm",
      "remark-math",
      "rehype-katex",
      "katex",
      "prosemirror-model",
      "prosemirror-state",
      "prosemirror-view",
      "@tiptap/core",
      "@tiptap/pm/model",
      "@tiptap/pm/state",
      "@tiptap/pm/view",
      "@tiptap/react",
      "@tiptap/starter-kit",
    ],
  },
  build: {
    rolldownOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [
            {
              name: "vendor-preload",
              test: /vite\/preload-helper/,
              priority: 50,
            },
            {
              name: "vendor-react",
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|use-sync-external-store)[\\/]/,
              priority: 45,
            },
            {
              name: "vendor-floating-ui",
              test: /[\\/]node_modules[\\/]@floating-ui[\\/]/,
              priority: 40,
            },
            {
              name: "vendor-state",
              test: /[\\/]node_modules[\\/](@tanstack|zustand)[\\/]/,
              priority: 35,
            },
            {
              name: "vendor-xterm",
              test: /[\\/]node_modules[\\/]@xterm[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-codemirror",
              test: /[\\/]node_modules[\\/](@codemirror|@lezer|codemirror)[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-tiptap",
              test: /[\\/]node_modules[\\/](@tiptap|prosemirror-|orderedmap|rope-sequence|w3c-keyname|linkifyjs)[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-markdown",
              test: /[\\/]node_modules[\\/](react-markdown|remark|remark-|rehype-|micromark|mdast-|hast-|unist-|unified|vfile|katex)[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-diffs",
              test: /[\\/]node_modules[\\/]@pierre[\\/]/,
              priority: 30,
            },
            {
              name: "vendor-shiki",
              test: /[\\/]node_modules[\\/](shiki|@shikijs[\\/](core|engine-javascript|engine-oniguruma|types|vscode-textmate))[\\/]/,
              priority: 25,
            },
            {
              name: "vendor-motion",
              test: /[\\/]node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/,
              priority: 30,
            },
            {
              name: "icons",
              test: /[\\/]src[\\/]shell[\\/](icons\.tsx|officialIconPaths\.ts)$/,
              priority: 20,
            },
            {
              name: "epitaxy-session-store",
              test: /[\\/]src[\\/]features[\\/]epitaxy[\\/](session[\\/]official(CodeSessionStore|CodeSessionHostApply|TranscriptParse|KbNoticeKinds|TasksAndPlan|StreamSessionStore)|officialStreamSmoother)\.ts$/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
