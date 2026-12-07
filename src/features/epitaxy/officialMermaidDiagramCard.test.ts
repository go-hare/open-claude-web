import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { CoworkAssistantMarkdown } from "../cowork/session/transcript/CoworkAssistantMarkdown";
import { CoworkMarkdown } from "../cowork/session/transcript/CoworkMarkdown";
import {
  isOfficialMermaidMarkdownLanguage,
  OfficialMermaidHit,
} from "./OfficialMermaidDiagramCard";
import {
  clearMermaidSvgCache,
  measureMermaidSvgDimensions,
  MERMAID_MAX_SOURCE_CHARS,
  MERMAID_MAX_SVG_CHARS,
  MermaidSvgCache,
  OFFICIAL_MERMAID_DARK_THEME,
  OFFICIAL_MERMAID_LIGHT_THEME,
  parseMermaidSvgElement,
  setCachedMermaidSvg,
  validateMermaidSvg,
} from "./officialMermaidRuntime";

afterEach(() => {
  clearMermaidSvgCache();
});

describe("isOfficialMermaidMarkdownLanguage", () => {
  it("accepts mermaid and mmd case-insensitively and trims whitespace", () => {
    expect(isOfficialMermaidMarkdownLanguage("mermaid")).toBe(true);
    expect(isOfficialMermaidMarkdownLanguage("MERMAID")).toBe(true);
    expect(isOfficialMermaidMarkdownLanguage(" mmd ")).toBe(true);
    expect(isOfficialMermaidMarkdownLanguage("MMD")).toBe(true);
  });

  it("rejects non-mermaid languages and empty values", () => {
    expect(isOfficialMermaidMarkdownLanguage("typescript")).toBe(false);
    expect(isOfficialMermaidMarkdownLanguage("javascript")).toBe(false);
    expect(isOfficialMermaidMarkdownLanguage("")).toBe(false);
    expect(isOfficialMermaidMarkdownLanguage(undefined)).toBe(false);
  });
});

describe("validateMermaidSvg", () => {
  it("accepts clean SVG markup, xlink:href links, benign foreignObject, local #use, and text containing on*= or javascript:", () => {
    const clean =
      '<svg version="1.1" viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg"><style>.edge { marker-end: url(#local-marker); }</style><g font-size="14"><polygon points="0,0 10,10 0,20" /><text>Hello</text></g></svg>';
    expect(validateMermaidSvg(clean)).toBe(true);
    expect(
      validateMermaidSvg('<svg><a xlink:href="https://example.com"><text>Docs</text></a></svg>'),
    ).toBe(true);
    expect(
      validateMermaidSvg("<svg><foreignObject><div>journey step</div></foreignObject></svg>"),
    ).toBe(true);
    expect(validateMermaidSvg("<svg><text>set online = true</text></svg>")).toBe(true);
    expect(validateMermaidSvg("<svg><tspan>config: onClick=handler</tspan></svg>")).toBe(true);
    expect(validateMermaidSvg("<svg><text>Avoid javascript: URLs</text></svg>")).toBe(true);
    expect(validateMermaidSvg('<svg><use href="#local-marker" /></svg>')).toBe(true);
  });

  it("rejects empty, non-SVG, oversized, entity-encoded URL, forbidden tag, external use/image, and unsafe CSS payloads", () => {
    expect(validateMermaidSvg("")).toBe(false);
    expect(validateMermaidSvg("   ")).toBe(false);
    expect(validateMermaidSvg("<div>not svg</div>")).toBe(false);
    expect(validateMermaidSvg("<svg><script>alert(1)</script></svg>")).toBe(false);
    expect(
      validateMermaidSvg('<svg><a href="javascript:alert(1)"><text>x</text></a></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg('<svg><a href="&#x6a;avascript:alert(1)"><text>x</text></a></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg('<svg><a href="&#106;avascript:alert(1)"><text>x</text></a></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg('<svg><a href="java&#x09;script:alert(1)"><text>x</text></a></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg('<svg><a xlink:href="&#x6a;avascript:alert(1)"><text>x</text></a></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg(
        '<svg><a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="><text>x</text></a></svg>',
      ),
    ).toBe(false);
    expect(validateMermaidSvg('<svg onclick="alert(1)"></svg>')).toBe(false);
    expect(validateMermaidSvg('<svg/onload=alert(1)></svg>')).toBe(false);
    expect(validateMermaidSvg('<svg><g onMouseOver = "evil()"></g></svg>')).toBe(false);
    expect(
      validateMermaidSvg('<svg><foreignObject><div onclick="alert(1)">bad</div></foreignObject></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg('<svg><foreignObject><iframe src="https://evil.test"></iframe></foreignObject></svg>'),
    ).toBe(false);
    expect(validateMermaidSvg('<svg><iframe src="https://evil.test"></iframe></svg>')).toBe(false);
    expect(validateMermaidSvg('<svg><object data="https://evil.test"></object></svg>')).toBe(false);
    expect(validateMermaidSvg('<svg><embed src="https://evil.test" /></svg>')).toBe(false);
    expect(
      validateMermaidSvg('<svg><animate attributeName="href" to="javascript:alert(1)" /></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg('<svg><set attributeName="onmouseover" to="alert(1)" /></svg>'),
    ).toBe(false);
    expect(validateMermaidSvg('<svg><feImage href="https://evil.test/x.png" /></svg>')).toBe(false);
    expect(validateMermaidSvg('<svg><use href="https://evil.test/x.svg#a" /></svg>')).toBe(false);
    expect(validateMermaidSvg('<svg><image href="https://evil.test/a.png" /></svg>')).toBe(false);
    expect(
      validateMermaidSvg('<svg><style>@import url("https://evil.test/a.css")</style></svg>'),
    ).toBe(false);
    expect(
      validateMermaidSvg('<svg><rect style="fill: url(https://evil.test/a.svg#g)" /></svg>'),
    ).toBe(false);

    const oversized = `<svg>${"a".repeat(MERMAID_MAX_SVG_CHARS)}</svg>`;
    expect(validateMermaidSvg(oversized)).toBe(false);
  });
});

describe("MermaidSvgCache", () => {
  it("evicts least-recently-used entry beyond entry cap and refreshes recency on hit", () => {
    const cache = new MermaidSvgCache({
      maxEntries: 2,
      maxTotalChars: 10_000,
      maxSingleSvgChars: 5_000,
    });

    expect(cache.set("a", "<svg>1</svg>")).toBe(true);
    expect(cache.set("b", "<svg>2</svg>")).toBe(true);

    // Touch "a" so "b" becomes the oldest entry.
    expect(cache.get("a")).toBe("<svg>1</svg>");

    expect(cache.set("c", "<svg>3</svg>")).toBe(true);
    expect(cache.size).toBe(2);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe("<svg>1</svg>");
    expect(cache.get("c")).toBe("<svg>3</svg>");
  });

  it("evicts oldest entries to stay under maxTotalChars and rejects oversized SVGs", () => {
    const cache = new MermaidSvgCache({
      maxEntries: 10,
      maxTotalChars: 30,
      maxSingleSvgChars: 20,
    });

    expect(cache.set("k1", "<svg>123456</svg>")).toBe(true); // 17 chars
    expect(cache.set("k2", "<svg>abcdef</svg>")).toBe(true); // 17 chars -> evicts k1
    expect(cache.get("k1")).toBeUndefined();
    expect(cache.get("k2")).toBe("<svg>abcdef</svg>");
    expect(cache.charCount).toBe(17);

    // Oversized single SVG (> 20 chars) is rejected without mutating existing entries.
    expect(cache.set("big", "<svg>123456789012345</svg>")).toBe(false);
    expect(cache.get("k2")).toBe("<svg>abcdef</svg>");
  });
});

describe("measureMermaidSvgDimensions", () => {
  const makeStub = (attrs: Record<string, string | null>) => ({
    getAttribute: (name: string) => attrs[name] ?? null,
  });

  it("parses space- and comma-delimited viewBox attributes", () => {
    expect(measureMermaidSvgDimensions(makeStub({ viewBox: "0 0 800 320" }))).toEqual({
      width: 800,
      height: 320,
    });
    expect(measureMermaidSvgDimensions(makeStub({ viewBox: "-10,-20,420.5,180.25" }))).toEqual({
      width: 420.5,
      height: 180.25,
    });
  });

  it("falls back to style max-width (4:3) and then 640x480 default", () => {
    expect(
      measureMermaidSvgDimensions(makeStub({ style: "max-width: 400px; height: auto;" })),
    ).toEqual({ width: 400, height: 300 });
    expect(measureMermaidSvgDimensions(makeStub({ viewBox: "0 0 0 0" }))).toEqual({
      width: 640,
      height: 480,
    });
    expect(measureMermaidSvgDimensions(makeStub({}))).toEqual({
      width: 640,
      height: 480,
    });
  });
});

describe("OfficialMermaidHit SSR behavior", () => {
  it("exports official 2.31226.1 dark and light Mermaid palettes", () => {
    expect(OFFICIAL_MERMAID_DARK_THEME.primaryTextColor).toBe("#E5E5E5");
    expect(OFFICIAL_MERMAID_DARK_THEME.tertiaryColor).toBe("#CC785C");
    expect(OFFICIAL_MERMAID_LIGHT_THEME.primaryTextColor).toBe("#191919");
    expect(OFFICIAL_MERMAID_LIGHT_THEME.primaryColor).toBe("#F0F0EB");
  });

  it("renders clean source fallback while streaming with no iframe or fixed 600px height", () => {
    const html = renderToStaticMarkup(
      createElement(OfficialMermaidHit, {
        source: "flowchart LR\n  A --> B",
        isStreaming: true,
      }),
    );

    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("600px");
    expect(html).toContain('data-testid="epitaxy-mermaid-fence"');
    expect(html).toContain('data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"');
    expect(html).toContain("flowchart LR");
  });

  it("renders custom codeBlock fallback when provided while streaming", () => {
    const html = renderToStaticMarkup(
      createElement(OfficialMermaidHit, {
        source: "graph TD\n  A --> B",
        isStreaming: true,
        codeBlock: createElement("div", { "data-testid": "custom-code-block" }, "custom source"),
      }),
    );

    expect(html).toContain('data-testid="custom-code-block"');
    expect(html).toContain("custom source");
    expect(html).not.toContain("<iframe");
  });

  it("renders official data-mermaid container when settled", () => {
    const html = renderToStaticMarkup(
      createElement(OfficialMermaidHit, {
        source: "flowchart TD\n  Start --> End",
        isStreaming: false,
      }),
    );

    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("600px");
    expect(html).toContain('data-official-source="c9e4d0c57-BmHhNzOZ.js:EpitaxyMermaidFence"');
    expect(html).toContain('data-testid="epitaxy-mermaid-fence"');
    expect(html).toContain('data-mermaid="true"');
    expect(html).toContain('aria-label="Mermaid diagram"');
  });

  it("renders Expand diagram and View source controls when settled SVG is cached", () => {
    const source = "graph LR\n  X --> Y";
    setCachedMermaidSvg("light", source, '<svg viewBox="0 0 100 50"><rect width="100" height="50"/></svg>');

    const html = renderToStaticMarkup(
      createElement(OfficialMermaidHit, {
        source,
        isStreaming: false,
      }),
    );

    expect(html).toContain('data-testid="epitaxy-mermaid-fence-expand"');
    expect(html).toContain('aria-label="Expand diagram"');
    expect(html).toContain('data-testid="epitaxy-mermaid-fence-view"');
    expect(html).toContain('aria-label="View source"');
  });

  it("falls back cleanly to source note when source exceeds max size limit", () => {
    const hugeSource = `graph TD\n  ${"A --> B\n".repeat(Math.ceil(MERMAID_MAX_SOURCE_CHARS / 8) + 1)}`;
    const html = renderToStaticMarkup(
      createElement(OfficialMermaidHit, {
        source: hugeSource,
        isStreaming: false,
      }),
    );

    expect(html).toContain("Unable to render diagram");
    expect(html).toContain('role="note"');
    expect(html).not.toContain("<iframe");
  });

  it("threads isStreaming into OfficialMermaidHit across CoworkMarkdown and CoworkAssistantMarkdown", () => {
    const partialFence = "```mermaid\nflowchart LR\n  A --> B";

    const coworkMarkdownHtml = renderToStaticMarkup(
      createElement(CoworkMarkdown, {
        isStreaming: true,
        text: partialFence,
      }),
    );
    expect(coworkMarkdownHtml).toContain('data-testid="epitaxy-mermaid-fence"');
    expect(coworkMarkdownHtml).toContain('<pre dir="ltr" data-mermaid="true"');
    expect(coworkMarkdownHtml).not.toContain('role="img"');

    const progressiveHtml = renderToStaticMarkup(
      createElement(CoworkAssistantMarkdown, {
        featureEvaluator: () => false,
        isStreaming: true,
        text: partialFence,
      }),
    );
    expect(progressiveHtml).toContain('<pre dir="ltr" data-mermaid="true"');
    expect(progressiveHtml).not.toContain('role="img"');

    const fadeHtml = renderToStaticMarkup(
      createElement(CoworkAssistantMarkdown, {
        featureEvaluator: (feature) => feature === "claudeai_streaming_fade_in_main",
        isStreaming: true,
        text: partialFence,
      }),
    );
    expect(fadeHtml).toContain('<pre dir="ltr" data-mermaid="true"');
    expect(fadeHtml).not.toContain('role="img"');

    const alluviumHtml = renderToStaticMarkup(
      createElement(CoworkAssistantMarkdown, {
        featureEvaluator: (feature) => feature === "claude_ai_alluvium_main",
        isStreaming: true,
        text: partialFence,
      }),
    );
    expect(alluviumHtml).toContain('<pre dir="ltr" data-mermaid="true"');
    expect(alluviumHtml).not.toContain('role="img"');

    const settledHtml = renderToStaticMarkup(
      createElement(CoworkAssistantMarkdown, {
        featureEvaluator: (feature) => feature === "claude_ai_alluvium_main",
        isStreaming: false,
        text: `${partialFence}\n\`\`\``,
      }),
    );
    expect(settledHtml).toContain('role="img"');
    expect(settledHtml).toContain('aria-label="Mermaid diagram"');
  });

  it("parseMermaidSvgElement uses HTML5 text/html parsing rather than strict image/svg+xml", () => {
    const seenTypes: string[] = [];
    const fakeSvg = { tagName: "svg", attributes: [], textContent: "" };
    const fakeDoc = {
      head: { querySelectorAll: () => [] },
      body: {
        querySelector: (selector: string) => (selector === "svg" ? fakeSvg : null),
        querySelectorAll: () => [fakeSvg],
      },
      querySelector: (selector: string) => (selector === "svg" ? fakeSvg : null),
    };
    (fakeSvg as unknown as { ownerDocument: unknown }).ownerDocument = fakeDoc;

    const originalDomParser = globalThis.DOMParser;
    globalThis.DOMParser = class MockDOMParser {
      parseFromString(_markup: string, type: string) {
        seenTypes.push(type);
        return fakeDoc as unknown as Document;
      }
    } as unknown as typeof DOMParser;

    try {
      const parsed = parseMermaidSvgElement('<svg><a xlink:href="https://example.com"></a></svg>');
      expect(parsed).toBe(fakeSvg);
      expect(seenTypes).toEqual(["text/html"]);
      expect(validateMermaidSvg('<svg><a xlink:href="https://example.com"></a></svg>')).toBe(true);
    } finally {
      globalThis.DOMParser = originalDomParser;
    }
  });
});
