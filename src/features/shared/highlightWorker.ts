import hljs from "highlight.js";

export type HighlightWorkerRequest = {
  id: number;
  code: string;
  language?: string;
};

export type HighlightWorkerResponse = {
  id: number;
  html: string;
  language?: string;
  error?: string;
};

type WorkerScope = {
  onmessage: ((event: MessageEvent<HighlightWorkerRequest>) => void) | null;
  postMessage: (message: HighlightWorkerResponse) => void;
};

export function highlightWithHljs(
  code: string,
  language?: string,
): { html: string; language?: string } {
  const normalized = language?.trim();
  if (normalized && hljs.getLanguage(normalized)) {
    const result = hljs.highlight(code, { language: normalized, ignoreIllegals: true });
    return {
      html: result.value,
      language: result.language ?? normalized,
    };
  }
  const result = hljs.highlightAuto(code);
  return {
    html: result.value,
    language: result.language,
  };
}

const workerScope =
  typeof window === "undefined"
  && typeof self !== "undefined"
  && typeof (self as unknown as Partial<WorkerScope>).postMessage === "function"
    ? (self as unknown as WorkerScope)
    : null;

if (workerScope) {
  workerScope.onmessage = (event: MessageEvent<HighlightWorkerRequest>) => {
    const { id, code, language } = event.data;
    try {
      const { html, language: resolvedLanguage } = highlightWithHljs(code, language);
      workerScope.postMessage({
        id,
        html,
        language: resolvedLanguage,
      });
    } catch (error) {
      workerScope.postMessage({
        id,
        html: "",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };
}
