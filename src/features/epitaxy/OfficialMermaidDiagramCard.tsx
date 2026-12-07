/**
 * Official Claude Desktop 2.31226.1 Mermaid diagram fence:
 *   - `c19e90103-CvUj-0ZH.js` (`Vh`) + `c9e4d0c57-BmHhNzOZ.js` (`EpitaxyMermaidFence`)
 *   - `shared-11-Bx4tMrIf.js` (`bx` theme variables)
 *   - `c3fde7009-B7oC3qov.js` (`_t` Expand Lightbox Dialog)
 *
 * Replaces fixed-600px iframe with auto-height inline ShadowRoot SVG rendered via
 * lazy-loaded `/sandbox-runtime/mermaid.min.js`, streaming-safe gating, live
 * `[data-mode]` theme updates, and an expandable zoomable Lightbox.
 */

import { Dialog } from "@base-ui-components/react/dialog";
import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon } from "../../shell/icons";
import { resolveOfficialTheme } from "./sandbox/officialSandboxConstants";
import {
  buildMermaidCacheKey,
  getCachedMermaidSvg,
  measureMermaidSvgDimensions,
  MERMAID_MAX_SOURCE_CHARS,
  mountMermaidSvgInShadowRoot,
  parseMermaidSvgElement,
  renderMermaidDiagram,
  type MermaidSvgDimensions,
  type OfficialMermaidThemeMode,
} from "./officialMermaidRuntime";

function isMermaidLanguage(language?: string): boolean {
  const lang = language?.trim().toLowerCase() ?? "";
  return lang === "mermaid" || lang === "mmd";
}

export function isOfficialMermaidMarkdownLanguage(language?: string): boolean {
  return isMermaidLanguage(language);
}

function readDocumentThemeMode(): OfficialMermaidThemeMode {
  if (typeof document === "undefined") return "light";
  const dataMode = document.documentElement.dataset.mode;
  if (dataMode === "dark") return "dark";
  if (dataMode === "light") return "light";
  return resolveOfficialTheme();
}

function useOfficialMermaidThemeMode(): OfficialMermaidThemeMode {
  const [mode, setMode] = useState<OfficialMermaidThemeMode>(readDocumentThemeMode);

  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
      return;
    }
    const root = document.documentElement;
    const syncMode = () => {
      setMode(readDocumentThemeMode());
    };
    syncMode();
    const observer = new MutationObserver(syncMode);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-mode", "class"],
    });
    return () => observer.disconnect();
  }, []);

  return mode;
}

type MermaidRenderState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; svg: string; key: string }
  | { status: "error" };

const DIAGRAM_CONTAINER_CLASS =
  "relative [contain:paint] overflow-x-auto rounded-[var(--msg-block-radius,0.5rem)] border-0.5 border-border-400 bg-bg-000/50 p-4";

const SOURCE_PRE_CLASS =
  "overflow-x-auto whitespace-pre rounded-[var(--msg-block-radius,0.5rem)] border-0.5 border-border-400 bg-bg-000/50 p-3.5 font-mono-ui text-sm";

const TOOLBAR_BUTTON_CLASS =
  "inline-flex items-center justify-center size-7 rounded-md text-text-400 hover:text-text-100 hover:bg-bg-200 transition-colors cursor-pointer select-none outline-none ring-focus disabled:opacity-50 disabled:pointer-events-none";

const LIGHTBOX_SHADOW_STYLE =
  ":host { display: block; } :host > svg { display: block; width: 100% !important; max-width: none !important; height: auto !important; }";

const ZOOM_STEP_FACTOR = 1.25;
const ZOOM_MAX_SCALE = 8;

function clampZoomScale(scale: number, fitScale: number): number {
  const minScale = Math.min(0.25, fitScale);
  return Math.min(ZOOM_MAX_SCALE, Math.max(minScale, scale));
}

function computeLightboxFitScale(dims: MermaidSvgDimensions): number {
  if (typeof window === "undefined") return 1;
  const maxStageWidth = Math.max(240, window.innerWidth * 0.9 - 48);
  const maxStageHeight = Math.max(200, window.innerHeight * 0.82 - 48);
  const scaleX = maxStageWidth / dims.width;
  const scaleY = maxStageHeight / dims.height;
  const fit = Math.min(1, scaleX, scaleY);
  return Number.isFinite(fit) && fit > 0 ? fit : 1;
}

function OfficialMermaidExpandDialog({
  open,
  onOpenChange,
  svg,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  svg: string;
}) {
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null);
  const [svgHostEl, setSvgHostEl] = useState<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState<MermaidSvgDimensions>({
    width: 640,
    height: 480,
  });
  const [fitScale, setFitScale] = useState(1);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (!open || !svg || !svgHostEl || typeof document === "undefined") {
      return;
    }

    const parsedSvg = parseMermaidSvgElement(svg);
    if (!parsedSvg) return;

    const dims = measureMermaidSvgDimensions(parsedSvg);
    const initialFit = computeLightboxFitScale(dims);
    setDimensions(dims);
    setFitScale(initialFit);
    setScale(initialFit);

    const root = svgHostEl.shadowRoot ?? svgHostEl.attachShadow({ mode: "open" });
    root.textContent = "";
    const styleEl = document.createElement("style");
    styleEl.textContent = LIGHTBOX_SHADOW_STYLE;
    const clonedSvg = document.importNode(parsedSvg, true);
    root.appendChild(styleEl);
    root.appendChild(clonedSvg);
  }, [open, svg, svgHostEl]);

  useEffect(() => {
    if (!open || !stageEl) return;

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const factor = Math.exp(-event.deltaY / 240);
      setScale((prev) => clampZoomScale(prev * factor, fitScale));
    };

    stageEl.addEventListener("wheel", onWheel, { passive: false });
    return () => stageEl.removeEventListener("wheel", onWheel);
  }, [open, stageEl, fitScale]);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => clampZoomScale(prev / ZOOM_STEP_FACTOR, fitScale));
  }, [fitScale]);

  const handleResetZoom = useCallback(() => {
    setScale(fitScale);
  }, [fitScale]);

  const handleZoomIn = useCallback(() => {
    setScale((prev) => clampZoomScale(prev * ZOOM_STEP_FACTOR, fitScale));
  }, [fitScale]);

  const minScale = Math.min(0.25, fitScale);
  const scaledWidth = Math.max(1, Math.round(dimensions.width * scale));
  const scaledHeight = Math.max(1, Math.round(dimensions.height * scale));
  const zoomPercent = Math.round(scale * 100);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-modal bg-backdrop draggable-none" />
        <Dialog.Popup
          data-testid="epitaxy-mermaid-lightbox"
          data-official-source="c3fde7009-B7oC3qov.js:_t"
          className="epitaxy-root fixed left-1/2 top-1/2 z-modal -translate-x-1/2 -translate-y-1/2 max-w-[90vw] flex flex-col rounded-xl border border-border-300 bg-surface-1 shadow-lg outline-none draggable-none overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border-300 bg-surface-2 px-3 py-2">
            <Dialog.Title className="text-sm font-medium text-primary">
              Mermaid diagram
            </Dialog.Title>
            <div className="flex items-center gap-1">
              <span className="text-xs text-muted tabular-nums px-3">
                {zoomPercent}%
              </span>
              <button
                type="button"
                aria-label="Zoom out"
                title="Zoom out"
                disabled={scale <= minScale + 0.001}
                className={TOOLBAR_BUTTON_CLASS}
                onClick={handleZoomOut}
              >
                <Icon name="Minus" size="sm" />
              </button>
              <button
                type="button"
                aria-label="Reset zoom"
                title="Reset zoom"
                className={TOOLBAR_BUTTON_CLASS}
                onClick={handleResetZoom}
              >
                <Icon name="ArrowCounterClockwise" size="sm" />
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                title="Zoom in"
                disabled={scale >= ZOOM_MAX_SCALE - 0.001}
                className={TOOLBAR_BUTTON_CLASS}
                onClick={handleZoomIn}
              >
                <Icon name="Add" size="sm" />
              </button>
              <Dialog.Close
                type="button"
                aria-label="Close"
                title="Close"
                className={TOOLBAR_BUTTON_CLASS}
              >
                <Icon name="X" size="sm" />
              </Dialog.Close>
            </div>
          </div>
          <div
            ref={setStageEl}
            role="region"
            aria-label="Expanded Mermaid diagram"
            tabIndex={0}
            className="max-w-[90vw] max-h-[82vh] overflow-auto bg-bg-100 p-6 outline-none"
          >
            <div
              ref={setSvgHostEl}
              dir="ltr"
              style={{
                width: `${scaledWidth}px`,
                height: `${scaledHeight}px`,
                marginInline: "auto",
              }}
            />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export interface OfficialMermaidDiagramCardProps {
  source: string;
  isStreaming?: boolean;
  codeBlock?: ReactNode;
}

function OfficialMermaidDiagramCardImpl({
  source,
  isStreaming = false,
  codeBlock,
}: OfficialMermaidDiagramCardProps) {
  const mode = useOfficialMermaidThemeMode();
  const trimmedSource = source.trim();
  const cacheKey = trimmedSource ? buildMermaidCacheKey(mode, trimmedSource) : "";

  const [renderState, setRenderState] = useState<MermaidRenderState>(() => {
    if (isStreaming) return { status: "idle" };
    if (!trimmedSource) return { status: "idle" };
    if (trimmedSource.length > MERMAID_MAX_SOURCE_CHARS) return { status: "error" };
    const cached = getCachedMermaidSvg(mode, trimmedSource);
    if (cached) {
      return { status: "success", svg: cached, key: cacheKey };
    }
    return { status: "loading" };
  });

  const [showSource, setShowSource] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const diagramHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isStreaming) {
      setRenderState((prev) => (prev.status === "idle" ? prev : { status: "idle" }));
      return;
    }

    if (!trimmedSource) {
      setRenderState((prev) => (prev.status === "idle" ? prev : { status: "idle" }));
      return;
    }

    if (trimmedSource.length > MERMAID_MAX_SOURCE_CHARS) {
      setRenderState((prev) => (prev.status === "error" ? prev : { status: "error" }));
      return;
    }

    const cached = getCachedMermaidSvg(mode, trimmedSource);
    if (cached) {
      setRenderState((prev) =>
        prev.status === "success" && prev.key === cacheKey && prev.svg === cached
          ? prev
          : { status: "success", svg: cached, key: cacheKey },
      );
      return;
    }

    const controller = new AbortController();
    setRenderState((prev) => (prev.status === "loading" ? prev : { status: "loading" }));

    void renderMermaidDiagram(trimmedSource, mode, controller.signal)
      .then(({ svg }) => {
        if (controller.signal.aborted) return;
        setRenderState({ status: "success", svg, key: cacheKey });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setRenderState({ status: "error" });
      });

    return () => {
      controller.abort();
    };
  }, [cacheKey, isStreaming, mode, trimmedSource]);

  useEffect(() => {
    if (renderState.status !== "success" || showSource) return;
    const host = diagramHostRef.current;
    if (!host) return;
    mountMermaidSvgInShadowRoot(host, renderState.svg);
  }, [renderState, showSource]);

  const defaultSourcePre = (
    <pre dir="ltr" data-mermaid="true" className={SOURCE_PRE_CLASS}>
      {source}
    </pre>
  );

  // Streaming-safe gating: defer Mermaid rendering until settled.
  if (isStreaming) {
    return (
      <div
        className="relative flex min-w-0 flex-col gap-xs"
        data-testid="epitaxy-mermaid-fence"
        data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"
      >
        {trimmedSource ? (
          codeBlock ?? defaultSourcePre
        ) : (
          <div
            dir="ltr"
            data-mermaid="true"
            role="img"
            aria-label="Mermaid diagram"
            className={`${DIAGRAM_CONTAINER_CLASS} animate-pulse`}
            style={{ minHeight: "88px" }}
          />
        )}
      </div>
    );
  }

  if (!trimmedSource) {
    return (
      <div
        className="relative flex min-w-0 flex-col gap-xs"
        data-testid="epitaxy-mermaid-fence"
        data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"
      >
        {codeBlock ?? defaultSourcePre}
      </div>
    );
  }

  if (renderState.status === "error") {
    return (
      <div
        className="relative flex min-w-0 flex-col gap-xs"
        data-testid="epitaxy-mermaid-fence"
        data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"
      >
        <p role="note" className="text-footnote text-muted">
          Unable to render diagram — showing source
        </p>
        {codeBlock ?? defaultSourcePre}
      </div>
    );
  }

  if (renderState.status !== "success") {
    return (
      <div
        className="relative flex min-w-0 flex-col gap-xs"
        data-testid="epitaxy-mermaid-fence"
        data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"
      >
        <div
          dir="ltr"
          data-mermaid="true"
          role="img"
          aria-label="Mermaid diagram"
          className={`${DIAGRAM_CONTAINER_CLASS} min-h-24 animate-pulse`}
        />
      </div>
    );
  }

  const controlsClassName = showSource
    ? "relative order-first flex justify-end gap-0.5 pb-0.75"
    : "absolute right-1.75 top-1.25 flex gap-0.5";

  return (
    <div
      className="relative flex min-w-0 flex-col gap-xs"
      data-testid="epitaxy-mermaid-fence"
      data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"
    >
      {showSource ? (
        codeBlock ?? defaultSourcePre
      ) : (
        <div
          ref={diagramHostRef}
          dir="ltr"
          data-mermaid="true"
          role="img"
          aria-label="Mermaid diagram"
          className={DIAGRAM_CONTAINER_CLASS}
        />
      )}
      <div className={controlsClassName}>
        {!showSource ? (
          <button
            type="button"
            data-testid="epitaxy-mermaid-fence-expand"
            aria-label="Expand diagram"
            title="Expand diagram"
            className={TOOLBAR_BUTTON_CLASS}
            onClick={() => setLightboxOpen(true)}
          >
            <Icon name="Expand" size="sm" />
          </button>
        ) : null}
        <button
          type="button"
          data-testid="epitaxy-mermaid-fence-view"
          aria-label={showSource ? "Preview" : "View source"}
          title={showSource ? "Preview" : "View source"}
          className={TOOLBAR_BUTTON_CLASS}
          onClick={() => setShowSource((prev) => !prev)}
        >
          <Icon name={showSource ? "Eye" : "Code"} size="sm" />
        </button>
      </div>
      <OfficialMermaidExpandDialog
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        svg={renderState.svg}
      />
    </div>
  );
}

export const OfficialMermaidDiagramCard = memo(OfficialMermaidDiagramCardImpl);
export const OfficialMermaidIframe = OfficialMermaidDiagramCard;

export function OfficialMermaidHit({
  source,
  isStreaming,
  codeBlock,
}: OfficialMermaidDiagramCardProps) {
  return (
    <div
      className="mb-2"
      data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"
    >
      <OfficialMermaidDiagramCard
        source={source}
        isStreaming={isStreaming}
        codeBlock={codeBlock}
      />
    </div>
  );
}
