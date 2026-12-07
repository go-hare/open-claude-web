import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { OfficialBackgroundTask } from "./officialTasksAndPlan";
import { OfficialWorkflowSurfaceCard } from "./OfficialWorkflowSurfaceCard";
import {
  extractOfficialWorkflowSurface,
  isOfficialWorkflowTool,
  officialWorkflowT1,
  officialWorkflowTitle,
  OFFICIAL_WORKFLOW_C0E_Y1,
  OFFICIAL_WORKFLOW_FOOTNOTE_ID,
  OFFICIAL_WORKFLOW_KIND,
  OFFICIAL_WORKFLOW_RAN_ID,
  OFFICIAL_WORKFLOW_RUNNING_ID,
  OFFICIAL_WORKFLOW_SOURCE_CD5A,
  OFFICIAL_WORKFLOW_STARTING_ID,
} from "./officialWorkflowSurface";

const here = path.dirname(fileURLToPath(import.meta.url));

describe("official Workflow T1 / E1 / C0e (cd5a)", () => {
  it("maps tool name Workflow to kind workflow (IBe.Workflow)", () => {
    expect(isOfficialWorkflowTool("Workflow")).toBe(true);
    expect(isOfficialWorkflowTool("Artifact")).toBe(false);
    expect(OFFICIAL_WORKFLOW_KIND).toBe("workflow");
    expect(OFFICIAL_WORKFLOW_SOURCE_CD5A).toBe("cd5a31703-B4nKQMBN.js");
  });

  it("T1 false on awaiting_approval / error", () => {
    expect(officialWorkflowT1({ name: "Workflow", status: "running" })).toBe(true);
    expect(officialWorkflowT1({ name: "Workflow", status: "completed" })).toBe(true);
    expect(officialWorkflowT1({ name: "Workflow", status: "pending" })).toBe(true);
    expect(officialWorkflowT1({ name: "Workflow", status: "awaiting_approval" })).toBe(false);
    expect(officialWorkflowT1({ name: "Workflow", status: "error" })).toBe(false);
    expect(officialWorkflowT1({ name: "Bash", status: "running" })).toBe(false);
  });

  it("Gfe title from description / name / title / script meta / scriptPath", () => {
    expect(officialWorkflowTitle({ description: "Ship the deck" })).toBe("Ship the deck");
    expect(officialWorkflowTitle({ name: "named" })).toBe("named");
    expect(officialWorkflowTitle({ title: "titled" })).toBe("titled");
    expect(officialWorkflowTitle({ script: "meta = { name: 'from-script' }\n" })).toBe("from-script");
    expect(officialWorkflowTitle({ scriptPath: "/tmp/flows/weekly.ts" })).toBe("weekly.ts");
  });

  it("compact for T1 running/preLaunch standalone; settled for error / inGroup / completed", () => {
    const running = extractOfficialWorkflowSurface({
      input: { description: "A" },
      name: "Workflow",
      status: "running",
    });
    expect(running?.compact).toBe(true);
    expect(running?.isPreLaunch).toBe(true);
    expect(
      extractOfficialWorkflowSurface({ input: { description: "A" }, name: "Workflow", status: "pending" })?.isPreLaunch,
    ).toBe(true);
    expect(
      extractOfficialWorkflowSurface({ input: { description: "A" }, name: "Workflow", status: "completed" })?.compact,
    ).toBe(false);
    expect(
      extractOfficialWorkflowSurface({ input: { description: "A" }, name: "Workflow", status: "error" })?.compact,
    ).toBe(false);
    expect(
      extractOfficialWorkflowSurface(
        { input: { description: "A" }, name: "Workflow", status: "running" },
        true,
      )?.compact,
    ).toBe(false);
    expect(extractOfficialWorkflowSurface({ input: {}, name: "Bash", status: "running" })).toBeNull();
  });
});

describe("OfficialWorkflowSurfaceCard C0e residual lock", () => {
  it("locks compact class, c52b/C0e verb ids, cd5a source, no startVmForPreview", () => {
    const card = readFileSync(path.join(here, "OfficialWorkflowSurfaceCard.tsx"), "utf8");
    const model = readFileSync(path.join(here, "officialWorkflowSurface.ts"), "utf8");
    expect(card).toContain("cd5a31703-B4nKQMBN.js");
    expect(card).toContain(":C0e");
    expect(card).toContain("group/tool my-[6px]");
    expect(OFFICIAL_WORKFLOW_C0E_Y1).toContain("group/tool my-[6px]");
    expect(OFFICIAL_WORKFLOW_C0E_Y1).toContain("pl-lg py-2.5");
    expect(model).toContain(OFFICIAL_WORKFLOW_RUNNING_ID);
    expect(model).toContain(OFFICIAL_WORKFLOW_RAN_ID);
    expect(model).toContain(OFFICIAL_WORKFLOW_STARTING_ID);
    expect(model).toContain(OFFICIAL_WORKFLOW_FOOTNOTE_ID);
    expect(card).toContain("onOpenTasks");
    expect(card).not.toContain("startVmForPreview");
    expect(card).not.toContain("iframe");
    expect(card).not.toContain("Spinner");
    expect(card).not.toContain("openTasksPaneAtTask");
    expect(OFFICIAL_WORKFLOW_SOURCE_CD5A).toBe("cd5a31703-B4nKQMBN.js");
  });
});

describe("OfficialWorkflowSurfaceCard C0e / E1 live task rendering", () => {
  it("renders Starting workflow + pulsing ghost cell for pre-launch standalone Workflow without task", () => {
    const html = renderToStaticMarkup(
      createElement(OfficialWorkflowSurfaceCard, {
        onOpenTasks: () => undefined,
        tool: {
          id: "toolu_prelaunch",
          input: { description: "Audit visual parity" },
          name: "Workflow",
          status: "running",
        },
      }),
    );

    expect(html).toContain('data-official-source="cd5a31703-B4nKQMBN.js:C0e"');
    expect(html).toContain("Audit visual parity");
    expect(html).toContain("Starting workflow");
    expect(html).toContain("epitaxy-agent-cell--ghost");
    expect(html).toContain('data-cell="ghost"');
    expect(html).toContain("repeat(auto-fill, 6px)");
    expect(html).toContain("max-height:62px");
    expect(html).toContain("grid w-full overflow-hidden");
    expect(html).toContain('aria-label="Waiting for agents to start"');
    expect(html).not.toContain("epitaxy-agent-cell--done");
    expect(html).not.toMatch(/>\d+<\/span> agents?/);
  });

  it("renders live Workflow footnote, 3 agents count, elapsed duration, dot matrix cells, and ghost cell when running task is provided", () => {
    vi.useFakeTimers();
    try {
      const now = Date.parse("2026-12-06T12:01:05.000Z");
      vi.setSystemTime(now);
      const startedAt = now - 65_000;

      const task: OfficialBackgroundTask = {
        taskId: "wf-live-1",
        taskType: "local_workflow",
        toolUseId: "toolu_live_1",
        index: 0,
        status: "running",
        description: "Fallback task title",
        startedAt,
        workflowProgress: [
          { type: "workflow_phase", index: 0, title: "Gold" },
          { type: "workflow_phase", index: 1, title: "Local" },
          {
            type: "workflow_agent",
            index: 0,
            label: "gold:inspector",
            state: "done",
            phaseIndex: 0,
          },
          {
            type: "workflow_agent",
            index: 1,
            label: "local:renderer",
            state: "progress",
            phaseIndex: 1,
            startedAt: now - 15_000,
            lastProgressAt: now - 2_000,
          },
          {
            type: "workflow_agent",
            index: 2,
            label: "local:selection",
            state: "error",
            phaseIndex: 1,
            error: "Timed out",
          },
        ],
      };

      const html = renderToStaticMarkup(
        createElement(OfficialWorkflowSurfaceCard, {
          onOpenTasks: () => undefined,
          task,
          tool: {
            id: "toolu_live_1",
            input: {},
            name: "Workflow",
            status: "running",
          },
        }),
      );

      expect(html).toContain('data-official-source="cd5a31703-B4nKQMBN.js:C0e"');
      expect(html).toContain("Fallback task title");
      expect(html).toContain('data-intl-id="pv1lF7n7cd">Workflow</span>');
      expect(html).not.toContain("Starting workflow");
      expect(html).toContain('<span class="text-secondary">3</span> agents');
      expect(html).toContain("1m 5s");
      expect(html).toContain("epitaxy-agent-cell--done");
      expect(html).toContain("epitaxy-agent-cell--running");
      expect(html).toContain("epitaxy-agent-cell--error");
      expect(html).toContain("epitaxy-agent-cell--ghost");
    } finally {
      vi.useRealTimers();
    }
  });

  it("switches from compact card to settled Ran workflow row when task is completed, failed, or stopped", () => {
    const baseTool = {
      id: "toolu_settled",
      input: { description: "Nightly parity sweep" },
      name: "Workflow",
      status: "running",
    };

    const completedHtml = renderToStaticMarkup(
      createElement(OfficialWorkflowSurfaceCard, {
        task: {
          taskId: "wf-done",
          taskType: "local_workflow",
          toolUseId: "toolu_settled",
          index: 0,
          status: "completed",
          description: "Nightly parity sweep",
        },
        tool: baseTool,
      }),
    );
    expect(completedHtml).toContain('data-official-source="cd5a31703-B4nKQMBN.js:E1"');
    expect(completedHtml).toContain("Ran workflow");
    expect(completedHtml).toContain("Nightly parity sweep");
    expect(completedHtml).not.toContain("Failed");
    expect(completedHtml).not.toContain("Stopped");
    expect(completedHtml).not.toContain("epitaxy-agent-cell--ghost");

    const failedHtml = renderToStaticMarkup(
      createElement(OfficialWorkflowSurfaceCard, {
        task: {
          taskId: "wf-fail",
          taskType: "local_workflow",
          toolUseId: "toolu_settled",
          index: 0,
          status: "failed",
          description: "Nightly parity sweep",
        },
        tool: baseTool,
      }),
    );
    expect(failedHtml).toContain('data-official-source="cd5a31703-B4nKQMBN.js:E1"');
    expect(failedHtml).toContain("Ran workflow");
    expect(failedHtml).toContain('data-intl-id="vXCeIi67rj">Failed</span>');
    expect(failedHtml).not.toContain("epitaxy-agent-cell--ghost");

    const stoppedHtml = renderToStaticMarkup(
      createElement(OfficialWorkflowSurfaceCard, {
        task: {
          taskId: "wf-stop",
          taskType: "local_workflow",
          toolUseId: "toolu_settled",
          index: 0,
          status: "stopped",
          description: "Nightly parity sweep",
        },
        tool: baseTool,
      }),
    );
    expect(stoppedHtml).toContain('data-official-source="cd5a31703-B4nKQMBN.js:E1"');
    expect(stoppedHtml).toContain("Ran workflow");
    expect(stoppedHtml).toContain('data-intl-id="1LBny5MvRa">Stopped</span>');
    expect(stoppedHtml).not.toContain("epitaxy-agent-cell--ghost");
  });

  it("renders settled Failed row when tool.isError is true even if a stale running task is passed", () => {
    const staleRunningTask: OfficialBackgroundTask = {
      taskId: "wf-stale-running",
      taskType: "local_workflow",
      toolUseId: "toolu_errored",
      index: 0,
      status: "running",
      description: "Deploy parity check",
      startedAt: Date.now() - 10_000,
    };

    const isErrorHtml = renderToStaticMarkup(
      createElement(OfficialWorkflowSurfaceCard, {
        onOpenTasks: () => undefined,
        task: staleRunningTask,
        tool: {
          id: "toolu_errored",
          input: { description: "Deploy parity check" },
          isError: true,
          name: "Workflow",
          status: "running",
        },
      }),
    );

    expect(isErrorHtml).toContain('data-official-source="cd5a31703-B4nKQMBN.js:E1"');
    expect(isErrorHtml).toContain("Ran workflow");
    expect(isErrorHtml).toContain("Deploy parity check");
    expect(isErrorHtml).toContain('data-intl-id="vXCeIi67rj">Failed</span>');
    expect(isErrorHtml).not.toContain('data-official-source="cd5a31703-B4nKQMBN.js:C0e"');
    expect(isErrorHtml).not.toContain("epitaxy-agent-cell--ghost");

    const errorStatusHtml = renderToStaticMarkup(
      createElement(OfficialWorkflowSurfaceCard, {
        onOpenTasks: () => undefined,
        task: staleRunningTask,
        tool: {
          id: "toolu_errored",
          input: { description: "Deploy parity check" },
          name: "Workflow",
          status: "error",
        },
      }),
    );

    expect(errorStatusHtml).toContain('data-official-source="cd5a31703-B4nKQMBN.js:E1"');
    expect(errorStatusHtml).toContain('data-intl-id="vXCeIi67rj">Failed</span>');
    expect(errorStatusHtml).not.toContain('data-official-source="cd5a31703-B4nKQMBN.js:C0e"');
  });
});
