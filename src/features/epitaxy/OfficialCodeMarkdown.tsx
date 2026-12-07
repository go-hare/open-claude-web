/**
 * Official assistant markdown pipeline from c11959232:
 * - kb: claude_ai_alluvium_main → wb (data-alluvium + vd committed/frontier);
 *       else structure-tracker streaming chunks (xd) + search_tree preprocess (ks)
 * - Jv.Provider value:isStreaming around both paths
 * - jb: react-markdown + remark-gfm + mb component map
 * - ab: Pierre File fence + copy (+ optional shell run hook later)
 * - ob/db: inline code / links
 */
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  memo,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { FileContents } from "@pierre/diffs";
import { File } from "@pierre/diffs/react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { evaluateCoworkMarkdownFeature } from "../cowork/session/transcript/CoworkAssistantMarkdown";
import {
  AlluviumMarkdown,
  OfficialCodeMarkdownImage,
  type AlluviumFenceBlock,
} from "../cowork/session/transcript/AlluviumMarkdown";
import { ConfirmDialog } from "../../shell/ConfirmDialog";
import { Icon } from "../../shell/icons";
import { OfficialButton } from "./OfficialEpitaxyComponents";
import { OfficialShellOutputText } from "./OfficialShellOutputText";
import { OfficialSpinner } from "./session/OfficialWorkingStatus";
import { useI18nText } from "../../i18n/footerMenuMessages";
import { SIDE_PANE_CHROME_MESSAGES } from "./officialCodeChromeMessages";
import { EpitaxyTranscriptActionContext } from "./session/epitaxyTranscriptActionContext";
import {
  officialStripInlineRunTrailingPrompt,
  useOfficialInlineRunForFence,
} from "./session/officialEpitaxyShellRunStore";
import {
  formatOfficialMarkdownLinkConfirmDescription,
  OFFICIAL_MARKDOWN_LINK_CONFIRM_COPY,
  shouldConfirmHttpHref,
  useOfficialMarkdownLinkConfirmReady,
} from "./officialMarkdownLinkConfirm";
import { isOfficialMermaidMarkdownLanguage, OfficialMermaidHit } from "./OfficialMermaidDiagramCard";
import { OfficialSearchTree, officialSearchTreeLanguage } from "./OfficialSearchTree";
import {
  looksLikeOfficialLocalPathHref,
  needsOfficialBrSplit,
  parseOfficialFileRef,
  splitOfficialBrMarkers,
  officialMarkdownUrlTransform as residualUrlTransform,
} from "./officialMarkdownMbResidual";
import { OfficialEuFileRef } from "./session/OfficialCcdFileContextMenu";
import { handleCoworkTranscriptLinkClick } from "../settings/coworkTranscriptLinks";
import { officialPierreLangFromPath } from "./diff/officialPierreLang";
import { useOfficialPierreTheme, useWorkerPool } from "./diff/OfficialPierreWorkerPool";
import { pierreTokenPaintOnPostRender } from "./diff/pierreTokenPaint";
import { highlightCode } from "../shared/highlightWorkerClient";
import "./diff/ensurePierreDiffsContainer";
import "katex/dist/katex.min.css";

/**
 * Official c119 bb fence residual:
 *   langSettled already gated by Alluvium code variant;
 *   search_tree → Ex; else ab (Pierre) / mermaid product delta.
 */
function renderOfficialCodeAlluviumFence(block: AlluviumFenceBlock, isStreaming = false) {
  const lang = block.lang
    ? (OFFICIAL_MD_LANG_ALIAS[block.lang.toLowerCase()] ?? block.lang)
    : "text";
  if (lang === officialSearchTreeLanguage || block.lang === officialSearchTreeLanguage) {
    return <OfficialSearchTree content={block.code} />;
  }
  // Official c9e4d0c57:EpitaxyMermaidFence via OfficialMermaidHit.
  if (isOfficialMermaidMarkdownLanguage(lang)) {
    return (
      <OfficialMermaidHit
        source={block.code}
        isStreaming={isStreaming}
        codeBlock={<OfficialAssistantCodeFence language={lang} text={block.code} />}
      />
    );
  }
  return <OfficialAssistantCodeFence language={lang} text={block.code} />;
}

/**
 * Official Jv (c11959232) — streaming context for markdown tree.
 * `createContext(false)`; kb wraps children in Jv.Provider value:isStreaming.
 */
export const OfficialCodeMarkdownStreamingContext = createContext(false);
const OfficialCodeMarkdownSessionContext = createContext<string | undefined>(undefined);
/** Official later Bu is Files preview markdown (`Sb`), not chat `xd`/`kb`. */
const OfficialMarkdownConfirmContext = createContext(false);

export function useOfficialCodeMarkdownStreaming(): boolean {
  return useContext(OfficialCodeMarkdownStreamingContext);
}

/** Official tb lang aliases. */
const OFFICIAL_MD_LANG_ALIAS: Record<string, string> = {
  env: "dotenv",
  vba: "vb",
};

/** Official rb inline code ring. */
const OFFICIAL_INLINE_CODE_CLASS = "rounded-[4px] outline-none hide-focus-ring ring-focus";
/** Official c19 `ya` on fence Play / Copy — keep composer from stealing the click. */
function officialFenceActionMouseDown(event: { preventDefault: () => void }) {
  event.preventDefault();
}
/** Official cb link class. */
const OFFICIAL_MD_LINK_CLASS =
  "text-[var(--accent)] hover:underline underline-offset-[1px] outline-none hide-focus-ring ring-focus rounded-r2";
/** Official nb shell langs for ab run affordance. */
const OFFICIAL_SHELL_LANGS = new Set(["bash", "sh", "shell", "zsh"]);

const OFFICIAL_SEARCH_TREE_BLOCK_RE = /<search_tree>([\s\S]*?)<\/search_tree>/g;

/**
 * Official kb (c11959232):
 *   n = el("claude_ai_alluvium_main")
 *   a = ks(children)
 *   {completedChunks, streamingChunk} = xd(a, isStreaming && !n)
 *   if (n) return Jv.Provider + epitaxy-markdown + wb({isStreaming, children:a})
 *   else map jb chunks + frontier
 *
 * Product: AlluviumMarkdown residual engine = official vd/ae (c93fb40ec) used by
 * c119 wb path; wrap with data-alluvium + contents to match c119 wb DOM.
 */
export function OfficialCodeMarkdown({
  isStreaming = false,
  sessionId,
  text,
}: {
  isStreaming?: boolean;
  sessionId?: string;
  text: string;
}) {
  const normalized = useMemo(() => preprocessOfficialCodeMarkdown(text), [text]);
  // Official el("claude_ai_alluvium_main") each render — missing/false → xd path.
  const alluviumEnabled = evaluateCoworkMarkdownFeature("claude_ai_alluvium_main") === true;
  // Official xd only when streaming && !alluvium.
  const { completedChunks, streamingChunk } = useOfficialCodeMarkdownChunks(
    normalized,
    isStreaming && !alluviumEnabled,
  );
  // Official: o = r || (0 === i.length ? a : "")
  const frontier = streamingChunk || (completedChunks.length === 0 ? normalized : "");
  const renderAlluviumFence = useCallback(
    (block: AlluviumFenceBlock) => renderOfficialCodeAlluviumFence(block, isStreaming),
    [isStreaming],
  );

  if (alluviumEnabled) {
    return (
      <OfficialCodeMarkdownStreamingContext.Provider value={isStreaming}>
        <OfficialCodeMarkdownSessionContext.Provider value={sessionId}>
          <div className="epitaxy-markdown" data-official-source="cd5a31703-B4nKQMBN.js:kb+wb">
            {/*
              Official wb → bb (c119): bare tags under .epitaxy-markdown for UI font
              (--family-ui / --text-body). NOT Cowork ye font-claude-response-body.
              Fence inject = ab / search_tree (official bb case"fence").
            */}
            <AlluviumMarkdown
              className="contents"
              dataAlluvium
              isStreaming={isStreaming}
              renderFence={renderAlluviumFence}
              sessionId={sessionId}
              text={normalized}
              variant="code"
            />
          </div>
        </OfficialCodeMarkdownSessionContext.Provider>
      </OfficialCodeMarkdownStreamingContext.Provider>
    );
  }

  return (
    <OfficialCodeMarkdownStreamingContext.Provider value={isStreaming}>
      <OfficialCodeMarkdownSessionContext.Provider value={sessionId}>
        <div className="epitaxy-markdown" data-official-source="cd5a31703-B4nKQMBN.js:kb+xd">
          {completedChunks.map((chunk, index) => (
            <OfficialCodeMarkdownChunk chunk={chunk} key={`c${index}`} />
          ))}
          {frontier ? <OfficialCodeMarkdownChunk chunk={frontier} key={`s${completedChunks.length}`} /> : null}
        </div>
      </OfficialCodeMarkdownSessionContext.Provider>
    </OfficialCodeMarkdownStreamingContext.Provider>
  );
}

/**
 * Chat / streaming surfaces still use OfficialCodeMarkdown (kb: alluvium or xd).
 * Prefer OfficialFileMarkdownContent for side-pane file preview (c119 `Sb`).
 */
export function MarkdownContent({ isStreaming = false, text }: { isStreaming?: boolean; text: string }) {
  return <OfficialCodeMarkdown isStreaming={isStreaming} text={text} />;
}

/**
 * Official c119 `Sb` — side-pane file markdown (vN when S preview).
 *
 * Residual structure:
 *   [optional YAML frontmatter dl]
 *   div.epitaxy-markdown.epitaxy-file-prose > pl(jb/mb)
 *
 * Must NOT use kb/Alluvium (`wb`/`bb`): official bb has no table kind; GFM tables
 * are mb residual (`div.overflow-x-auto > table`). `.epitaxy-file-prose` is
 * `display:block` (official CSS) so wide tables adapt via overflow-x inside
 * `max-w-[72ch]` instead of stretching the flex chat column shell.
 */
export const OfficialFileMarkdownContent = memo(function OfficialFileMarkdownContent({
  text,
}: {
  text: string;
}) {
  const parsed = useMemo(() => parseOfficialFileMarkdownFrontmatter(text), [text]);
  const body = parsed?.body ?? text;
  return (
    <>
      {parsed && parsed.fields.length > 0 ? (
        <dl
          className="grid grid-cols-[max-content_1fr] items-baseline gap-x-[28px] gap-y-g8 mb-[24px] pb-[20px] border-b border-t3"
          data-official-source="cd5a31703-B4nKQMBN.js:Sb.frontmatter"
        >
          {parsed.fields.map(({ key, value }) => (
            <Fragment key={key}>
              <dt className="text-footnote text-t5">{formatOfficialFrontmatterKey(key)}</dt>
              <dd className="text-body text-assistant-primary min-w-0 break-words">{value}</dd>
            </Fragment>
          ))}
        </dl>
      ) : null}
      <OfficialMarkdownConfirmContext.Provider value={true}>
        <div
          className="epitaxy-markdown epitaxy-file-prose"
          data-official-source="cd5a31703-B4nKQMBN.js:Sb"
        >
          <OfficialCodeMarkdownChunk chunk={body} />
        </div>
      </OfficialMarkdownConfirmContext.Provider>
    </>
  );
});

/** Official Mb — stringify frontmatter field values for the file-pane dl. */
function formatOfficialFrontmatterValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(formatOfficialFrontmatterValue).join(", ");
  if (value == null) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** Official Cb — title-case frontmatter keys (`foo_bar` → `Foo bar`). */
function formatOfficialFrontmatterKey(key: string): string {
  const spaced = key.replace(/[-_]/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/**
 * Official Sb frontmatter split (`---` … `---`).
 * Residual uses full YAML (`As`); product bridge parses a plain scalar object map
 * without adding a yaml dependency. Parse failure → `{ fields: [], body }` (official catch).
 */
function parseOfficialFileMarkdownFrontmatter(
  source: string,
): { fields: Array<{ key: string; value: string }>; body: string } | null {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return null;
  const body = match[2].replace(/^\n+/, "");
  try {
    const raw = parseOfficialSimpleFrontmatterObject(match[1]);
    if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
      return { fields: [], body };
    }
    return {
      fields: Object.entries(raw).map(([key, value]) => ({
        key,
        value: formatOfficialFrontmatterValue(value),
      })),
      body,
    };
  } catch {
    return { fields: [], body };
  }
}

/** Minimal YAML-like map for residual As bridge (scalar / nested-object-as-JSON only). */
function parseOfficialSimpleFrontmatterObject(yamlLike: string): Record<string, unknown> | null {
  const trimmed = yamlLike.trim();
  if (!trimmed) return {};
  // Prefer JSON object when authors used JSON frontmatter.
  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  }
  const out: Record<string, unknown> = {};
  for (const line of yamlLike.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    // Nested / list YAML → residual As handles; product leaves fields empty via throw.
    if (/^\s/.test(line) || line.trimStart().startsWith("-")) {
      throw new Error("nested frontmatter");
    }
    const m = line.match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let raw = m[2].trim();
    if (raw === "" || raw === "|" || raw === ">") {
      out[key] = "";
      continue;
    }
    if (
      (raw.startsWith('"') && raw.endsWith('"')) ||
      (raw.startsWith("'") && raw.endsWith("'"))
    ) {
      out[key] = raw.slice(1, -1);
      continue;
    }
    if (raw === "true") {
      out[key] = true;
      continue;
    }
    if (raw === "false") {
      out[key] = false;
      continue;
    }
    if (raw === "null" || raw === "~") {
      out[key] = null;
      continue;
    }
    if (/^-?\d+(\.\d+)?$/.test(raw)) {
      out[key] = Number(raw);
      continue;
    }
    // Inline [a, b] / {a: b} JSON-ish
    if ((raw.startsWith("[") && raw.endsWith("]")) || (raw.startsWith("{") && raw.endsWith("}"))) {
      try {
        out[key] = JSON.parse(raw.replace(/(['"])?([A-Za-z0-9_]+)\1\s*:/g, '"$2":').replace(/'/g, '"'));
        continue;
      } catch {
        // fall through as string
      }
    }
    out[key] = raw;
  }
  return out;
}

/** Official jb (memoized react-markdown root) + eb plugins (gfm always; math/katex when `$`). */
const OfficialCodeMarkdownChunk = memo(function OfficialCodeMarkdownChunk({ chunk }: { chunk: string }) {
  const hasMath = chunk.includes("$");
  const remarkPlugins = useMemo(
    () => (hasMath ? [remarkMath, remarkGfm] : [remarkGfm]),
    [hasMath],
  );
  const rehypePlugins = useMemo(
    () => (hasMath
      ? [[rehypeKatex, { errorColor: "inherit", output: "htmlAndMathml", strict: false }] as const]
      : []),
    [hasMath],
  );
  return (
    <ReactMarkdown
      components={officialMarkdownComponents}
      rehypePlugins={rehypePlugins as never}
      remarkPlugins={remarkPlugins}
      urlTransform={officialMarkdownUrlTransform}
    >
      {chunk}
    </ReactMarkdown>
  );
}, (previous, next) => previous.chunk === next.chunk);

/**
 * Official mb component map (c11959232) keys only:
 * code, pre, li, input, a, img, table, th, td.
 * (No p/h1–h6/ul/ol/blockquote/hr — react-markdown defaults + .epitaxy-markdown CSS.)
 * Product bridges: CustomEvent open-file for ru/mu; optional mermaid pre branch (index residual, not c119 mb).
 */
const officialMarkdownComponents = {
  code: OfficialMarkdownInlineCode,
  pre: OfficialMarkdownPre,
  a: OfficialMarkdownAnchor,
  img: OfficialMarkdownImage,
  table: OfficialMarkdownTable,
  th: OfficialMarkdownTh,
  td: OfficialMarkdownTd,
  li: OfficialMarkdownListItem,
  input: OfficialMarkdownInput,
};

/** Exported for official YN plan markdown (JN): spreads mb + mark/pre overrides. */
export const officialMarkdownComponentsBase = officialMarkdownComponents;

function OfficialMarkdownInlineCode({
  children,
  className,
}: ComponentPropsWithoutRef<"code"> & { node?: unknown }) {
  // Do not spread react-markdown's `node` AST (leaks node="[object Object]" on DOM).
  // Fenced blocks: className language-* lives on code inside pre — handled by pre.
  if (className?.includes("language-")) {
    return <code className={className}>{children}</code>;
  }
  // Official ob: string child only → hu file-ref → ru wrapper (product: CustomEvent open).
  const text = typeof children === "string" ? children : null;
  const fileRef = text ? parseOfficialFileRef(text) : null;
  if (fileRef) {
    return (
      <OfficialEuFileRef
        className={`${OFFICIAL_INLINE_CODE_CLASS} border-0 p-0 m-0 bg-transparent cursor-pointer`}
        fileRef={fileRef}
        source="cd5a31703-B4nKQMBN.js:ob+ru"
      >
        {/* Official: rb on ru wrapper; bare <code> inside */}
        <code>{text}</code>
      </OfficialEuFileRef>
    );
  }
  return <code className={OFFICIAL_INLINE_CODE_CLASS}>{children}</code>;
}

function OfficialMarkdownPre({ children }: { children?: ReactNode }) {
  // Official mb.pre: Jv streaming + empty → <pre />; else lang → Ex/ab.
  const isStreaming = useOfficialCodeMarkdownStreaming();
  if (isValidElement(children)) {
    const props = children.props as { children?: ReactNode; className?: string };
    const raw = typeof props.children === "string" ? props.children.replace(/\n$/, "") : "";
    if (isStreaming && raw === "") {
      return <pre data-official-source="cd5a31703-B4nKQMBN.js:mb.pre empty" />;
    }
    const lang = props.className
      ? parseLanguageClass(props.className)
      : "text";
    // Official c9e4d0c57:EpitaxyMermaidFence via OfficialMermaidHit.
    if (isOfficialMermaidMarkdownLanguage(lang)) {
      return (
        <OfficialMermaidHit
          source={raw}
          isStreaming={isStreaming}
          codeBlock={<OfficialAssistantCodeFence language={lang} text={raw} />}
        />
      );
    }
    if (lang === officialSearchTreeLanguage) {
      return <OfficialSearchTree content={raw} />;
    }
    return <OfficialAssistantCodeFence language={lang} text={raw} />;
  }
  return <>{children}</>;
}

function openOfficialMarkdownHttpHref(url: string): void {
  const synthetic = { preventDefault() {} };
  if (handleCoworkTranscriptLinkClick(synthetic, url)) return;
  window.open(url, "_blank", "noopener,noreferrer");
}

function OfficialMarkdownAnchor({ href, children }: { href?: string; children?: ReactNode }) {
  // Official db: decodeURI-safe path / external; product bridge CustomEvent for local paths.
  // Official later Bu is Files `Sb` only — chat xd uses handleCoworkTranscriptLinkClick.
  const confirmFilesHttp = useContext(OfficialMarkdownConfirmContext);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmReady = useOfficialMarkdownLinkConfirmReady(confirmOpen && confirmFilesHttp);
  let resolvedHref = href;
  if (resolvedHref) {
    try {
      resolvedHref = decodeURI(resolvedHref);
    } catch {
      // keep raw
    }
  }
  if (resolvedHref && looksLikeOfficialLocalPathHref(resolvedHref)) {
    const fileRef = parseOfficialFileRef(resolvedHref) ?? { path: resolvedHref };
    return (
      <OfficialEuFileRef
        className={OFFICIAL_MD_LINK_CLASS}
        fileRef={fileRef}
        source="cd5a31703-B4nKQMBN.js:db file"
      >
        {children}
      </OfficialEuFileRef>
    );
  }
  const confirmHref = resolvedHref ?? href ?? "";
  const confirmHttp = confirmFilesHttp && shouldConfirmHttpHref(confirmHref);
  return (
    <>
      <a
        className={OFFICIAL_MD_LINK_CLASS}
        href={href}
        onClick={
          resolvedHref
            ? (event) => {
                if (confirmHttp) {
                  event.preventDefault();
                  setConfirmOpen(true);
                  return;
                }
                handleCoworkTranscriptLinkClick(event, resolvedHref);
              }
            : undefined
        }
        rel="noreferrer"
        target="_blank"
      >
        {children}
      </a>
      {confirmHttp ? (
        <ConfirmDialog
          confirmText={
            <span data-intl-id={OFFICIAL_MARKDOWN_LINK_CONFIRM_COPY.confirm.id}>
              {OFFICIAL_MARKDOWN_LINK_CONFIRM_COPY.confirm.defaultMessage}
            </span>
          }
          confirmDisabled={!confirmReady}
          isOpen={confirmOpen}
          message={
            <span data-intl-id={OFFICIAL_MARKDOWN_LINK_CONFIRM_COPY.description.id}>
              {formatOfficialMarkdownLinkConfirmDescription(confirmHref)}
            </span>
          }
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => {
            openOfficialMarkdownHttpHref(confirmHref);
          }}
          title={
            <span data-intl-id={OFFICIAL_MARKDOWN_LINK_CONFIRM_COPY.title.id}>
              {OFFICIAL_MARKDOWN_LINK_CONFIRM_COPY.title.defaultMessage}
            </span>
          }
          variant="danger"
        />
      ) : null}
    </>
  );
}

function OfficialMarkdownImage(props: ComponentPropsWithoutRef<"img">) {
  const src = typeof props.src === "string" ? props.src : undefined;
  const sessionId = useContext(OfficialCodeMarkdownSessionContext);
  // Official pb: relative src goes through cu() → readSessionImageAsDataUrl.
  return <OfficialCodeMarkdownImage alt={props.alt ?? ""} sessionId={sessionId} src={src} />;
}

function OfficialMarkdownTable({ children }: { children?: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  );
}

function renderOfficialBrChildren(children: ReactNode): ReactNode {
  if (!needsOfficialBrSplit(children)) return children;
  return splitOfficialBrMarkers(children).map((part, index) =>
    typeof part === "string" ? (
      <Fragment key={index}>{part}</Fragment>
    ) : (
      <br key={index} />
    ),
  );
}

function OfficialMarkdownTh({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  // Official th: style + yl(children)
  return <th style={style}>{renderOfficialBrChildren(children)}</th>;
}

function OfficialMarkdownTd({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  // Official td: style + yl(children)
  return <td style={style}>{renderOfficialBrChildren(children)}</td>;
}

function OfficialMarkdownListItem({ children, className }: { children?: ReactNode; className?: string }) {
  // Official li: non-task drops className; task-list-item flex layout.
  if (!className?.includes("task-list-item")) {
    return <li>{children}</li>;
  }
  const parts = Children.toArray(children);
  return (
    <li
      className="flex items-start gap-g3 decoration-1 [&:has(>[data-done])]:line-through [&:has(>[data-done])]:text-[var(--t5)]"
    >
      {parts[0]}
      <span className="flex-1 min-w-0">{parts.slice(1)}</span>
    </li>
  );
}

function OfficialMarkdownInput({
  type,
  checked,
  disabled,
}: {
  type?: string;
  checked?: boolean;
  disabled?: boolean;
}) {
  // Official input: disabled checkbox → done / not-done glyphs; CheckSelection size "m".
  if (type !== "checkbox" || !disabled) {
    return <input checked={checked} disabled={disabled} readOnly type={type} />;
  }
  const box = "shrink-0 size-[16px] mt-[1px] flex items-center justify-center";
  if (checked) {
    return (
      <span className={`${box} text-assistant-primary`} data-done>
        <Icon name="CheckSelection" size="m" />
        <span className="sr-only">done</span>
      </span>
    );
  }
  return (
    <span className={box}>
      <span aria-hidden className="block w-[12px] h-[12px] rounded-full border border-[var(--t5)]" />
      <span className="sr-only">not done</span>
    </span>
  );
}

/**
 * Official hb urlTransform — re-export residual with react-markdown signature.
 * Strips javascript: etc.; img src pass; no-scheme paths allowed for db bridge.
 */
export function officialMarkdownUrlTransform(
  url: string,
  key?: string,
  node?: { tagName?: string } | null,
): string {
  return residualUrlTransform(url, key ?? "href", node);
}

function parseLanguageClass(className: string) {
  const match = /language-(\S+)/.exec(className);
  const raw = match?.[1] ?? "text";
  return OFFICIAL_MD_LANG_ALIAS[raw.toLowerCase()] ?? raw;
}

function resolveMarkdownLang(language?: string) {
  if (!language) return "text";
  const mapped = officialPierreLangFromPath(`file.${language}`);
  return mapped !== "text" ? mapped : language;
}

function hashCodeCacheKey(value: string) {
  // Official sb FNV-1a 32-bit.
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const MAX_WORKER_HIGHLIGHT_CODE_LENGTH = 100 * 1024;
const HLJS_CLASS_NAME_RE = /^(?:hljs|language)-[A-Za-z0-9_-]+(?: [A-Za-z0-9_-]+)*$/;
const HLJS_HTML_TAG_RE = /<(\/?)span(?:\s+class="([^"]*)")?>|<[^>]*>/g;
const HLJS_ENTITY_RE = /&(?:amp|lt|gt|quot|#x27|#39|#x2F|#(\d+)|#x([0-9a-fA-F]+));/g;

function decodeHljsEntities(input: string): string {
  if (!input.includes("&")) return input;
  return input.replace(HLJS_ENTITY_RE, (entity, dec?: string, hex?: string) => {
    switch (entity) {
      case "&amp;":
        return "&";
      case "&lt;":
        return "<";
      case "&gt;":
        return ">";
      case "&quot;":
        return '"';
      case "&#x27;":
      case "&#39;":
        return "'";
      case "&#x2F;":
        return "/";
      default: {
        const codePoint = dec
          ? Number.parseInt(dec, 10)
          : hex
            ? Number.parseInt(hex, 16)
            : Number.NaN;
        return Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : entity;
      }
    }
  });
}

/**
 * Parses highlight.js HTML output into safe React elements without dangerouslySetInnerHTML.
 * Only allows `<span class="hljs-...">` / `<span class="language-...">` and `</span>`;
 * rejects any unexpected tag or imbalance.
 */
function parseHljsHtmlToNodes(html: string): ReactNode[] | null {
  type Frame = { className: string | null; children: ReactNode[] };
  const stack: Frame[] = [{ className: null, children: [] }];
  let lastIndex = 0;
  let keyIndex = 0;

  HLJS_HTML_TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HLJS_HTML_TAG_RE.exec(html)) !== null) {
    if (match.index > lastIndex) {
      stack[stack.length - 1].children.push(
        decodeHljsEntities(html.slice(lastIndex, match.index)),
      );
    }
    const fullTag = match[0];
    const isClosing = match[1] === "/";
    const className = match[2];

    if (isClosing && fullTag === "</span>") {
      if (stack.length <= 1) return null;
      const completed = stack.pop()!;
      stack[stack.length - 1].children.push(
        <span className={completed.className ?? undefined} key={keyIndex++}>
          {completed.children}
        </span>,
      );
    } else if (
      !isClosing
      && className !== undefined
      && fullTag === `<span class="${className}">`
      && HLJS_CLASS_NAME_RE.test(className)
    ) {
      stack.push({ className, children: [] });
    } else {
      return null;
    }

    lastIndex = match.index + fullTag.length;
  }

  if (lastIndex < html.length) {
    stack[stack.length - 1].children.push(decodeHljsEntities(html.slice(lastIndex)));
  }

  if (stack.length !== 1) return null;
  return stack[0].children;
}

/**
 * Official ab (c11959232):
 * Pierre File fence + copy button; shell run affordance when single-line bash/! prefix
 * (official j: Ps() && nb/bang && single-line; Play → vt.run / Grt.queueCommand).
 */
export function OfficialAssistantCodeFence({ language, text }: { language?: string; text: string }) {
  const theme = useOfficialPierreTheme();
  const workerPool = useWorkerPool();
  const chrome = useI18nText(SIDE_PANE_CHROME_MESSAGES);
  const actions = useContext(EpitaxyTranscriptActionContext);
  // Official ab reads Jv streaming: cacheKey undefined while streaming.
  const isStreaming = useOfficialCodeMarkdownStreaming();
  const sessionId = useContext(OfficialCodeMarkdownSessionContext) ?? actions?.sessionId;
  const runId = useId();
  const inline = useOfficialInlineRunForFence(runId);
  const strippedOutput = officialStripInlineRunTrailingPrompt(inline.output);
  const [copied, setCopied] = useState(false);
  const [highlighted, setHighlighted] = useState<{ key: string; nodes: ReactNode[] } | null>(null);
  const trimmed = text.trimEnd();
  const isTextLang = !language || language === "text";
  const withoutBang = isTextLang ? trimmed.replace(/^![ \t]*/, "") : trimmed;
  const bangShell = withoutBang !== trimmed;
  const isSingleLine = !/[\r\n]/.test(withoutBang);
  // Official j: Ps() && (nb.has(lang) || bang) && single-line. Product: session + runInTerminal.
  const canRunShell = Boolean(sessionId && actions?.runInTerminal)
    && (OFFICIAL_SHELL_LANGS.has((language ?? "").toLowerCase()) || bangShell)
    && !/[\r\n]/.test(withoutBang);
  const lang = resolveMarkdownLang(language);
  const canWorkerHighlight =
    !workerPool
    && !isStreaming
    && !isTextLang
    && text.length > 0
    && text.length <= MAX_WORKER_HIGHLIGHT_CODE_LENGTH;
  const highlightKey = canWorkerHighlight && language ? `${language}\0${text}` : null;

  useEffect(() => {
    if (!highlightKey || !language) {
      setHighlighted(null);
      return;
    }
    const controller = new AbortController();
    void highlightCode(text, language, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        const nodes = parseHljsHtmlToNodes(result.html);
        setHighlighted(nodes ? { key: highlightKey, nodes } : null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHighlighted(null);
        }
      });
    return () => {
      controller.abort();
    };
  }, [highlightKey, language, text]);
  // Official c19 `_g(1 + run + hiddenChars)` then padding-end `calc(K + 1ch)`.
  const actionCount = 1 + (canRunShell ? 1 : 0);
  const gutter = `calc(var(--cds-h-control)*${actionCount} + 3px*${actionCount - 1} + var(--cds-pad-xs)*3 + 2px)`;
  const cacheKey = isStreaming ? undefined : `${lang}:${hashCodeCacheKey(trimmed)}:${trimmed.length}`;
  const file = useMemo<FileContents>(() => ({
    name: "code",
    contents: trimmed,
    lang: lang as FileContents["lang"],
    ...(cacheKey ? { cacheKey } : {}),
  }), [cacheKey, lang, trimmed]);
  const options = useMemo(() => ({
    theme,
    disableFileHeader: true,
    disableLineNumbers: true,
    overflow: "wrap" as const,
    // Official c19 `nt`: pad.md / 10px+1ch, Xs liga, data-code clip+contain, line 1lh.
    unsafeCSS: `[data-file] { padding: var(--cds-pad-md) calc(${gutter} + 1ch) var(--cds-pad-md) calc(10px + 1ch); letter-spacing: calc(round(up, 1ch, 1px / 64) - 1ch); font-feature-settings: "liga", "clig", "calt"; } [data-code] { padding-block: 0; overflow: clip; contain: content; scrollbar-gutter: auto; } [data-line] { min-height: 1lh; padding-inline: 0; line-height: var(--cds-leading-code); } [data-line]:hover { background: transparent; }`,
    onPostRender: pierreTokenPaintOnPostRender,
  }), [gutter, theme]);

  const showInline = Boolean(strippedOutput || inline.error);
  const widthClass = showInline ? "w-full" : "w-fit min-w-[min(100%,318px)]";
  const actionOffset = isSingleLine
    ? "mt-[calc(var(--cds-pad-md)+var(--cds-leading-code)/2-var(--cds-h-control)/2)]"
    : "mt-1.25";
  return (
    <div className={`epitaxy-codeblock relative max-w-full ${widthClass}`} data-official-source="c19e90103-CvUj-0ZH.js:Bg">
      <div className="relative">
        <div className="epitaxy-diff epitaxy-fence rounded-lg overflow-clip">
          {workerPool ? (
            <File file={file} options={options} />
          ) : (
            <pre
              className="m-0 text-code whitespace-pre-wrap break-words epitaxy-code-card"
              style={{
                padding: `var(--cds-pad-md) calc(${gutter} + 1ch) var(--cds-pad-md) calc(10px + 1ch)`,
              }}
            >
              <code className={language ? `language-${language}` : undefined}>
                {highlightKey && highlighted?.key === highlightKey ? highlighted.nodes : text}
              </code>
            </pre>
          )}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-1.75 flex items-start overflow-y-clip pb-0.5">
          <div className={`pointer-events-auto sticky flex gap-0.75 ${actionOffset}`}>
          {canRunShell ? (
            inline.running ? (
              <OfficialButton
                ariaLabel={chrome.cancel}
                customIcon={
                  <span className="grid place-items-center">
                    <span className="col-start-1 row-start-1 flex transition-opacity group-hover/btn:opacity-0 group-focus-visible/btn:opacity-0">
                      <OfficialSpinner size="s" inheritColor />
                    </span>
                    <span className="col-start-1 row-start-1 flex opacity-0 transition-opacity group-hover/btn:opacity-100 group-focus-visible/btn:opacity-100">
                      <Icon name="XCrossCloseMedium" size="s" />
                    </span>
                  </span>
                }
                onClick={() => actions?.cancelInTerminal?.()}
                onMouseDown={officialFenceActionMouseDown}
                size="base"
                tooltip={chrome.runningClickToCancel}
                variant="ghost"
              />
            ) : (
              <OfficialButton
                ariaLabel={chrome.runInTerminal}
                icon="Play"
                onClick={() => actions?.runInTerminal?.(withoutBang, runId)}
                onMouseDown={officialFenceActionMouseDown}
                size="base"
                variant="ghost"
              />
            )
          ) : null}
          <OfficialButton
            ariaLabel={copied ? chrome.copied : chrome.copyCode}
            icon={copied ? "Check" : "Copy"}
            onClick={() => {
              void navigator.clipboard?.writeText(text).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1200);
              }).catch(() => undefined);
            }}
            onMouseDown={officialFenceActionMouseDown}
            size="base"
            variant="ghost"
          />
          </div>
        </div>
      </div>
      {showInline ? (
        <div className="mt-[var(--p4)] rounded-r6 bg-t1 font-mono text-code max-h-[160px] overflow-y-auto px-[var(--p6)] py-[var(--p4)]">
          <pre className="text-assistant-secondary whitespace-pre-wrap break-all">
            {inline.error ? (
              <span className="text-destructive-default">{inline.error}</span>
            ) : (
              <OfficialShellOutputText command={withoutBang}>{strippedOutput ?? ""}</OfficialShellOutputText>
            )}
          </pre>
        </div>
      ) : null}
    </div>
  );
}

/** Official ks: search_tree tags → fenced search_tree. */
function preprocessOfficialCodeMarkdown(text: string | undefined | null) {
  // Guard: callers must pass `text` prop (not children). Empty string is valid.
  if (typeof text !== "string" || text.length === 0) return "";
  return text.includes("<search_tree>")
    ? text.replace(OFFICIAL_SEARCH_TREE_BLOCK_RE, (_match, body: string) => `\n\n\`\`\`search_tree\n${body.trim()}\n\`\`\`\n\n`)
    : text;
}

/**
 * Official xd / Oe structure-tracker streaming chunks (c93fb40ec Oe + c119 kb).
 * Completes a chunk when a structure closes or a blank line ends a paragraph.
 *
 * CRITICAL: compute synchronously on text change (useMemo), not via useEffect.
 * useEffect lagged one paint behind zE 60fps ticks → frontier jumped in chunks
 * (looked like whole-message dump even when smoother was gradual).
 */
function useOfficialCodeMarkdownChunks(text: string, isStreaming: boolean) {
  return useMemo(() => {
    if (!isStreaming) return { completedChunks: text ? [text] : [], streamingChunk: "" };
    if (!text) return { completedChunks: [], streamingChunk: "" };
    const tracker = new OfficialMarkdownStructureTracker();
    const lines = text.split("\n");
    const completedChunks: string[] = [];
    let pendingLines: string[] = [];
    let completedThrough = -1;
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? "";
      const { insideStructure, previousLineWasEmpty, structureJustClosed } = tracker.processLine(line);
      pendingLines.push(line);
      if (
        structureJustClosed
        || (!insideStructure && line.trim() === "" && pendingLines.length > 1 && !previousLineWasEmpty)
      ) {
        while (pendingLines.length > 0 && (pendingLines[pendingLines.length - 1] ?? "").trim() === "") {
          pendingLines.pop();
        }
        if (pendingLines.length > 0) {
          completedChunks.push(pendingLines.join("\n"));
          completedThrough = index;
          pendingLines = [];
        }
      }
    }
    return {
      completedChunks,
      streamingChunk: lines.slice(completedThrough + 1).join("\n"),
    };
  }, [isStreaming, text]);
}

/** Official structure tracker used by xd chunking. */
class OfficialMarkdownStructureTracker {
  private codeBlockDelimiter = "";
  private inBlockquote = false;
  private inCodeBlock = false;
  private inList = false;
  private inMathBlock = false;
  private inTable = false;
  private lastLineWasEmpty = true;

  reset() {
    this.inBlockquote = false;
    this.inCodeBlock = false;
    this.codeBlockDelimiter = "";
    this.inList = false;
    this.inMathBlock = false;
    this.inTable = false;
    this.lastLineWasEmpty = true;
  }

  processLine(line: string) {
    const trimmed = line.trim();
    const wasInsideStructure = this.isInsideStructure();
    if ((trimmed.startsWith("```") || trimmed.startsWith("~~~")) && !this.inMathBlock) {
      if (this.inCodeBlock) {
        if (trimmed.startsWith(this.codeBlockDelimiter)) {
          this.inCodeBlock = false;
          this.codeBlockDelimiter = "";
        }
      } else {
        this.inCodeBlock = true;
        this.codeBlockDelimiter = trimmed.substring(0, 3);
      }
    }
    if (trimmed === "$$" && !this.inCodeBlock) this.inMathBlock = !this.inMathBlock;
    const inCodeOrMath = this.inCodeBlock || this.inMathBlock;
    if (/^[-*+]|\d+\./.test(trimmed) && !inCodeOrMath) this.inList = true;
    else if (this.inList && trimmed === "") this.inList = false;
    if (line.includes("|") && !inCodeOrMath) this.inTable = true;
    else if (this.inTable && trimmed === "") this.inTable = false;
    const isBlockquoteLine = trimmed.startsWith(">");
    if (isBlockquoteLine && !inCodeOrMath) this.inBlockquote = true;
    else if (this.inBlockquote && trimmed === "" && !isBlockquoteLine) this.inBlockquote = false;
    const previousLineWasEmpty = this.lastLineWasEmpty;
    this.lastLineWasEmpty = trimmed === "";
    return {
      insideStructure: this.isInsideStructure(),
      previousLineWasEmpty,
      structureJustClosed: wasInsideStructure && !this.isInsideStructure(),
    };
  }

  private isInsideStructure() {
    return this.inBlockquote || this.inCodeBlock || this.inList || this.inMathBlock || this.inTable;
  }
}
