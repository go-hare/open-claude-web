/**
 * Official Claude Desktop 2.31226.1 Mermaid runtime:
 *   - Theme palettes (`shared-11-Bx4tMrIf.js`: `_x` dark / `vx` light)
 *   - Lazy `/sandbox-runtime/mermaid.min.js` loader (zero main-bundle bloat)
 *   - Serialized render queue (guards global `mermaid.initialize` mutation)
 *   - LRU SVG cache + SVG safety validator + ShadowRoot mounter
 */

export type OfficialMermaidThemeMode = "light" | "dark";

export const OFFICIAL_MERMAID_DARK_THEME = {
  primaryTextColor: "#E5E5E5",
  lineColor: "#A1A1A1",
  primaryColor: "transparent",
  primaryBorderColor: "#A1A1A1",
  secondaryColor: "transparent",
  tertiaryColor: "#CC785C",
  actorTextColor: "#E5E5E5",
  actorLineColor: "#A1A1A1",
  signalColor: "#E5E5E5",
  signalTextColor: "#E5E5E5",
  noteBkgColor: "#2D2D2D",
  noteTextColor: "#E5E5E5",
  noteBorderColor: "#A1A1A1",
} as const;

export const OFFICIAL_MERMAID_LIGHT_THEME = {
  primaryTextColor: "#191919",
  lineColor: "#91918D",
  primaryColor: "#F0F0EB",
  primaryBorderColor: "#D9D8D5",
  secondaryColor: "#F5E6D8",
  tertiaryColor: "#CC785C",
  actorTextColor: "#191919",
  actorLineColor: "#91918D",
  signalColor: "#191919",
  signalTextColor: "#191919",
  noteBkgColor: "#F0F0EB",
  noteTextColor: "#191919",
  noteBorderColor: "#D9D8D5",
} as const;

export const MERMAID_MAX_TEXT_SIZE = 20_000;
export const MERMAID_MAX_EDGES = 400;
export const MERMAID_MAX_SOURCE_CHARS = 262_144;
export const MERMAID_MAX_SVG_CHARS = 512_000;

export const MERMAID_CACHE_MAX_ENTRIES = 48;
export const MERMAID_CACHE_MAX_TOTAL_CHARS = 4_000_000;

const MERMAID_SCRIPT_SRC = "/sandbox-runtime/mermaid.min.js";
const MERMAID_RENDER_TIMEOUT_MS = 10_000;

const DEFAULT_SHADOW_STYLE =
  ":host > div > svg { display: block; max-width: 100%; height: auto; margin-inline: auto; }";

export interface MermaidRenderResult {
  svg: string;
  diagramId: string;
}

export interface MermaidSvgDimensions {
  width: number;
  height: number;
}

interface MermaidGlobal {
  initialize: (config: Record<string, unknown>) => void;
  render: (id: string, text: string) => Promise<{ svg: string } | string>;
}

declare global {
  interface Window {
    mermaid?: MermaidGlobal;
  }
}

export function buildMermaidCacheKey(mode: OfficialMermaidThemeMode, code: string): string {
  return JSON.stringify([mode, code]);
}

export class MermaidSvgCache {
  private readonly maxEntries: number;
  private readonly maxTotalChars: number;
  private readonly maxSingleSvgChars: number;
  private readonly entries = new Map<string, string>();
  private totalChars = 0;

  constructor(options?: {
    maxEntries?: number;
    maxTotalChars?: number;
    maxSingleSvgChars?: number;
  }) {
    this.maxEntries = options?.maxEntries ?? MERMAID_CACHE_MAX_ENTRIES;
    this.maxTotalChars = options?.maxTotalChars ?? MERMAID_CACHE_MAX_TOTAL_CHARS;
    this.maxSingleSvgChars = options?.maxSingleSvgChars ?? MERMAID_MAX_SVG_CHARS;
  }

  get size(): number {
    return this.entries.size;
  }

  get charCount(): number {
    return this.totalChars;
  }

  get(key: string): string | undefined {
    const value = this.entries.get(key);
    if (value === undefined) return undefined;
    // Refresh recency for LRU eviction.
    this.entries.delete(key);
    this.entries.set(key, value);
    return value;
  }

  set(key: string, svg: string): boolean {
    if (svg.length === 0 || svg.length > this.maxSingleSvgChars || svg.length > this.maxTotalChars) {
      return false;
    }

    const existing = this.entries.get(key);
    if (existing !== undefined) {
      this.totalChars -= existing.length;
      this.entries.delete(key);
    }

    while (
      this.entries.size > 0 &&
      (this.entries.size >= this.maxEntries || this.totalChars + svg.length > this.maxTotalChars)
    ) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldestVal = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      if (oldestVal !== undefined) {
        this.totalChars -= oldestVal.length;
      }
    }

    if (this.entries.size >= this.maxEntries || this.totalChars + svg.length > this.maxTotalChars) {
      return false;
    }

    this.entries.set(key, svg);
    this.totalChars += svg.length;
    return true;
  }

  clear(): void {
    this.entries.clear();
    this.totalChars = 0;
  }
}

const defaultSvgCache = new MermaidSvgCache();

export function getCachedMermaidSvg(
  mode: OfficialMermaidThemeMode,
  code: string,
): string | undefined {
  return defaultSvgCache.get(buildMermaidCacheKey(mode, code));
}

export function setCachedMermaidSvg(
  mode: OfficialMermaidThemeMode,
  code: string,
  svg: string,
): boolean {
  return defaultSvgCache.set(buildMermaidCacheKey(mode, code), svg);
}

export function clearMermaidSvgCache(): void {
  defaultSvgCache.clear();
}

const FORBIDDEN_SVG_TAGS = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "applet",
  "base",
  "meta",
  "link",
  "form",
  "input",
  "textarea",
  "select",
  "button",
  "animate",
  "animatetransform",
  "animatemotion",
  "set",
  "feimage",
  "handler",
  "listener",
]);

const URL_BEARING_ATTRS = new Set([
  "href",
  "xlink:href",
  "src",
  "action",
  "formaction",
]);

const FRAGMENT_ONLY_URL_TAGS = new Set(["use", "image"]);

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  colon: ":",
  tab: "\t",
  newline: "\n",
  nbsp: "\u00a0",
};

function decodeHtmlEntities(input: string): string {
  if (!input.includes("&")) return input;
  return input
    .replace(/&#x([0-9a-fA-F]+);?/gi, (match, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    })
    .replace(/&#([0-9]+);?/g, (match, dec: string) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    })
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => {
      const decoded = NAMED_HTML_ENTITIES[name.toLowerCase()];
      return decoded ?? match;
    });
}

function decodeCssEscapes(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_m, hex: string) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/\\([^\n\r\f0-9a-fA-F])/g, "$1");
}

function normalizeUrlAttrValue(value: string): string {
  return value.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
}

function isSafeCssText(css: string): boolean {
  if (!css) return true;
  const cleaned = decodeCssEscapes(css);
  if (/@import\b/i.test(cleaned)) return false;
  if (/expression\s*\(/i.test(cleaned)) return false;
  if (/javascript\s*:/i.test(cleaned)) return false;

  const urlOpenRe = /url\s*\(/gi;
  let match: RegExpExecArray | null;
  while ((match = urlOpenRe.exec(cleaned)) !== null) {
    const start = match.index + match[0].length;
    const end = cleaned.indexOf(")", start);
    if (end < 0) return false;
    let target = cleaned.slice(start, end).trim();
    if (
      (target.startsWith('"') && target.endsWith('"')) ||
      (target.startsWith("'") && target.endsWith("'"))
    ) {
      target = target.slice(1, -1).trim();
    }
    const normalizedTarget = target.replace(/[\u0000-\u0020]+/g, "");
    if (!normalizedTarget.startsWith("#")) return false;
  }

  return true;
}

function isSafeAttribute(lowerTag: string, attrName: string, attrValue: string): boolean {
  const lowerAttr = attrName.toLowerCase();
  if (/^on/i.test(lowerAttr)) return false;

  if (URL_BEARING_ATTRS.has(lowerAttr)) {
    const normalized = normalizeUrlAttrValue(attrValue);
    if (
      normalized.startsWith("javascript:") ||
      normalized.startsWith("vbscript:") ||
      normalized.startsWith("data:")
    ) {
      return false;
    }
    if (FRAGMENT_ONLY_URL_TAGS.has(lowerTag) && !normalized.startsWith("#")) {
      return false;
    }
  }

  if (lowerAttr === "style" && !isSafeCssText(attrValue)) {
    return false;
  }

  return true;
}

/**
 * Parse a Mermaid SVG string using the HTML5 parser so valid Mermaid v11 SVGs
 * using `xlink:href` without `xmlns:xlink` are preserved without XML truncation.
 */
export function parseMermaidSvgElement(svg: string): SVGElement | null {
  if (typeof DOMParser === "undefined" || typeof svg !== "string") return null;
  const doc = new DOMParser().parseFromString(svg, "text/html");
  return doc.body?.querySelector("svg") ?? doc.querySelector("svg");
}

function validateDomElement(el: Element): boolean {
  const lowerTag = el.tagName.toLowerCase();
  if (FORBIDDEN_SVG_TAGS.has(lowerTag)) return false;
  if (lowerTag === "style" && !isSafeCssText(el.textContent ?? "")) return false;
  const attrs = el.attributes;
  for (let j = 0; j < attrs.length; j += 1) {
    const attr = attrs[j];
    if (!isSafeAttribute(lowerTag, attr.name, attr.value)) return false;
  }
  return true;
}

function validateDomSubtree(root: ParentNode): boolean {
  const stack: ParentNode[] = [root];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) continue;
    const elements = current.querySelectorAll("*");
    for (let i = 0; i < elements.length; i += 1) {
      const el = elements[i];
      if (!validateDomElement(el)) return false;
      if (el.tagName.toLowerCase() === "template" && "content" in el && el.content) {
        stack.push(el.content as DocumentFragment);
      }
    }
  }
  return true;
}

function validateMermaidSvgWithDom(svg: string): boolean {
  const svgEl = parseMermaidSvgElement(svg);
  if (!svgEl) return false;
  const doc = svgEl.ownerDocument;
  if (doc?.head && !validateDomSubtree(doc.head)) return false;
  if (doc?.body) {
    return validateDomSubtree(doc.body);
  }
  return validateDomElement(svgEl) && validateDomSubtree(svgEl);
}

function isTagNameStartChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTagNameChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 58 || // :
    code === 45 || // -
    code === 95 // _
  );
}

function isWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";
}

function validateMermaidSvgWithScanner(svg: string): boolean {
  const len = svg.length;
  let i = 0;
  let foundSvgTag = false;

  while (i < len) {
    const lt = svg.indexOf("<", i);
    if (lt < 0) break;
    i = lt;

    if (svg.startsWith("<!--", i)) {
      const end = svg.indexOf("-->", i + 4);
      i = end < 0 ? len : end + 3;
      continue;
    }
    if (svg.startsWith("<![CDATA[", i)) {
      const end = svg.indexOf("]]>", i + 9);
      i = end < 0 ? len : end + 3;
      continue;
    }
    if (svg.startsWith("<?", i) || svg.startsWith("<!", i)) {
      const end = svg.indexOf(">", i + 2);
      i = end < 0 ? len : end + 1;
      continue;
    }
    if (i + 1 < len && svg[i + 1] === "/") {
      const end = svg.indexOf(">", i + 2);
      i = end < 0 ? len : end + 1;
      continue;
    }
    if (i + 1 >= len || !isTagNameStartChar(svg[i + 1])) {
      i += 1;
      continue;
    }

    const nameStart = i + 1;
    let cursor = nameStart + 1;
    while (cursor < len && isTagNameChar(svg[cursor])) {
      cursor += 1;
    }
    const lowerTag = svg.slice(nameStart, cursor).toLowerCase();
    if (lowerTag === "svg") {
      foundSvgTag = true;
    }
    if (FORBIDDEN_SVG_TAGS.has(lowerTag)) {
      return false;
    }

    let selfClosing = false;
    while (cursor < len) {
      while (cursor < len && (isWhitespace(svg[cursor]) || svg[cursor] === "/")) {
        if (svg[cursor] === "/" && cursor + 1 < len && svg[cursor + 1] === ">") {
          selfClosing = true;
        }
        cursor += 1;
      }
      if (cursor >= len) break;
      if (svg[cursor] === ">") {
        cursor += 1;
        break;
      }

      const attrStart = cursor;
      while (
        cursor < len &&
        !isWhitespace(svg[cursor]) &&
        svg[cursor] !== "=" &&
        svg[cursor] !== ">" &&
        svg[cursor] !== "/"
      ) {
        cursor += 1;
      }
      if (cursor === attrStart) {
        cursor += 1;
        continue;
      }
      const attrName = svg.slice(attrStart, cursor);

      while (cursor < len && isWhitespace(svg[cursor])) {
        cursor += 1;
      }

      let rawValue = "";
      if (cursor < len && svg[cursor] === "=") {
        cursor += 1;
        while (cursor < len && isWhitespace(svg[cursor])) {
          cursor += 1;
        }
        if (cursor < len && (svg[cursor] === '"' || svg[cursor] === "'")) {
          const quote = svg[cursor];
          cursor += 1;
          const valStart = cursor;
          const valEnd = svg.indexOf(quote, valStart);
          if (valEnd < 0) {
            rawValue = svg.slice(valStart);
            cursor = len;
          } else {
            rawValue = svg.slice(valStart, valEnd);
            cursor = valEnd + 1;
          }
        } else {
          const valStart = cursor;
          while (cursor < len && !isWhitespace(svg[cursor]) && svg[cursor] !== ">") {
            cursor += 1;
          }
          rawValue = svg.slice(valStart, cursor);
        }
      }

      const decodedValue = decodeHtmlEntities(rawValue);
      if (!isSafeAttribute(lowerTag, attrName, decodedValue)) {
        return false;
      }
    }

    i = cursor;

    if (lowerTag === "style" && !selfClosing) {
      const rest = svg.slice(i);
      const closeMatch = /<\/style(?:\s[^>]*)?>/i.exec(rest);
      const rawStyle = closeMatch ? rest.slice(0, closeMatch.index) : rest;
      if (!isSafeCssText(rawStyle) || !isSafeCssText(decodeHtmlEntities(rawStyle))) {
        return false;
      }
      i = closeMatch ? i + closeMatch.index + closeMatch[0].length : len;
    }
  }

  return foundSvgTag;
}

export function validateMermaidSvg(svg: string): boolean {
  if (typeof svg !== "string") return false;
  if (!svg.trim() || svg.length > MERMAID_MAX_SVG_CHARS) return false;
  if (typeof DOMParser !== "undefined") {
    return validateMermaidSvgWithDom(svg);
  }
  return validateMermaidSvgWithScanner(svg);
}

/**
 * Official `c78c8eb97:n` SVG dimension probe:
 * viewBox (w, h) -> inline `max-width: Npx` (4:3) -> 640x480 fallback.
 */
export function measureMermaidSvgDimensions(
  svgEl: Pick<SVGElement, "getAttribute">,
): MermaidSvgDimensions {
  const viewBox = svgEl.getAttribute("viewBox");
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4) {
      const width = parts[2];
      const height = parts[3];
      if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
        return { width, height };
      }
    }
  }

  const styleAttr = svgEl.getAttribute("style");
  if (styleAttr) {
    const match = /max-width\s*:\s*([0-9]+(?:\.[0-9]+)?)px/i.exec(styleAttr);
    if (match) {
      const width = Number(match[1]);
      if (Number.isFinite(width) && width > 0) {
        return { width, height: width * 0.75 };
      }
    }
  }

  return { width: 640, height: 480 };
}

interface MountedShadowState {
  root: ShadowRoot;
  styleEl: HTMLStyleElement;
  containerEl: HTMLDivElement;
  lastSvg: string;
  lastStyle: string;
}

const mountedShadowStates = new WeakMap<HTMLElement, MountedShadowState>();

export function mountMermaidSvgInShadowRoot(
  host: HTMLElement,
  svg: string,
  styleText: string = DEFAULT_SHADOW_STYLE,
): ShadowRoot {
  let state = mountedShadowStates.get(host);
  if (!state) {
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    root.textContent = "";
    const styleEl = document.createElement("style");
    styleEl.textContent = styleText;
    const containerEl = document.createElement("div");
    root.appendChild(styleEl);
    root.appendChild(containerEl);
    state = {
      root,
      styleEl,
      containerEl,
      lastSvg: "",
      lastStyle: styleText,
    };
    mountedShadowStates.set(host, state);
  }

  if (state.lastStyle !== styleText) {
    state.styleEl.textContent = styleText;
    state.lastStyle = styleText;
  }

  if (state.lastSvg !== svg) {
    state.containerEl.innerHTML = svg;
    state.lastSvg = svg;
  }

  return state.root;
}

let mermaidLoadPromise: Promise<MermaidGlobal> | null = null;

export function loadMermaidRuntime(): Promise<MermaidGlobal> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("Mermaid runtime requires a browser environment"));
  }
  if (window.mermaid) {
    return Promise.resolve(window.mermaid);
  }
  if (mermaidLoadPromise) {
    return mermaidLoadPromise;
  }

  mermaidLoadPromise = new Promise<MermaidGlobal>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = MERMAID_SCRIPT_SRC;
    script.async = true;

    script.onload = () => {
      if (window.mermaid) {
        resolve(window.mermaid);
      } else {
        mermaidLoadPromise = null;
        script.remove();
        reject(new Error("Mermaid global missing after script load"));
      }
    };

    script.onerror = () => {
      mermaidLoadPromise = null;
      script.remove();
      reject(new Error(`Failed to load ${MERMAID_SCRIPT_SRC}`));
    };

    document.head.appendChild(script);
  });

  return mermaidLoadPromise;
}

function createAbortError(): Error {
  const err = new Error("Mermaid render aborted");
  err.name = "AbortError";
  return err;
}

function cleanupMermaidTempNodes(diagramId: string): void {
  if (typeof document === "undefined") return;
  document.getElementById(`d${diagramId}`)?.remove();
  const stray = document.getElementById(diagramId);
  if (stray && stray.parentElement === document.body) {
    stray.remove();
  }
}

let renderQueue: Promise<void> = Promise.resolve();
let renderSequence = 0;

function raceWithTimeoutAndAbort<T>(
  promise: Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(createAbortError());
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Mermaid render timed out"));
    }, timeoutMs);

    signal?.addEventListener("abort", onAbort, { once: true });

    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}

export function renderMermaidDiagram(
  code: string,
  mode: OfficialMermaidThemeMode,
  signal?: AbortSignal,
): Promise<MermaidRenderResult> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  const trimmed = code.trim();
  if (!trimmed) {
    return Promise.reject(new Error("Mermaid source is empty"));
  }
  if (trimmed.length > MERMAID_MAX_SOURCE_CHARS) {
    return Promise.reject(new Error("Mermaid source exceeds size limit"));
  }

  const cached = getCachedMermaidSvg(mode, trimmed);
  if (cached) {
    const diagramId = `mermaid-epx-cache-${++renderSequence}`;
    return Promise.resolve({ svg: cached, diagramId });
  }

  const task = renderQueue.then(async (): Promise<MermaidRenderResult> => {
    if (signal?.aborted) {
      throw createAbortError();
    }

    const cachedAfterWait = getCachedMermaidSvg(mode, trimmed);
    if (cachedAfterWait) {
      return {
        svg: cachedAfterWait,
        diagramId: `mermaid-epx-cache-${++renderSequence}`,
      };
    }

    const mermaid = await loadMermaidRuntime();
    if (signal?.aborted) {
      throw createAbortError();
    }

    const diagramId = `mermaid-epx-${++renderSequence}`;
    const themeVariables =
      mode === "dark" ? OFFICIAL_MERMAID_DARK_THEME : OFFICIAL_MERMAID_LIGHT_THEME;

    mermaid.initialize({
      startOnLoad: false,
      htmlLabels: false,
      securityLevel: "strict",
      maxTextSize: MERMAID_MAX_TEXT_SIZE,
      maxEdges: MERMAID_MAX_EDGES,
      fontFamily: "inherit",
      theme: "base",
      themeVariables,
    });

    try {
      const rendered = await raceWithTimeoutAndAbort(
        mermaid.render(diagramId, trimmed),
        MERMAID_RENDER_TIMEOUT_MS,
        signal,
      );
      const svg = typeof rendered === "string" ? rendered : rendered?.svg ?? "";
      if (!validateMermaidSvg(svg)) {
        throw new Error("Rendered Mermaid SVG failed safety validation");
      }
      setCachedMermaidSvg(mode, trimmed, svg);
      return { svg, diagramId };
    } finally {
      cleanupMermaidTempNodes(diagramId);
    }
  });

  // Never let a failed render poison subsequent tasks in the queue.
  renderQueue = task.then(
    () => undefined,
    () => undefined,
  );

  return task;
}
