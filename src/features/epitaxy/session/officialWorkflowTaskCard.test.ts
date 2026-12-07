import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ChatMessage } from "../../../adapters/desktopBridge/types";
import {
  extractWorkflowOutputText,
  OfficialWorkflowTaskCard,
  parseWorkflowOutputBackfill,
} from "./OfficialWorkflowTaskCard";
import {
  cleanWorkflowSummary,
  effectiveWorkflowAgentState,
  formatCompactWorkflowTokens,
  formatOfficialWorkflowDuration,
  formatOfficialWorkflowModel,
  groupOfficialWorkflowProgress,
  mergeOfficialWorkflowProgress,
  normalizeOfficialWorkflowProgress,
  OFFICIAL_WORKFLOW_STALL_MS,
  OFFICIAL_WORKFLOW_UNPHASED_INDEX,
  parseOfficialTasks,
  settleOfficialWorkflowProgress,
  type OfficialBackgroundTask,
  type OfficialWorkflowProgressItem,
} from "./officialTasksAndPlan";

function msg(raw: Record<string, unknown>, id = "m1"): ChatMessage {
  return {
    id,
    role: "system",
    text: "",
    createdAt: typeof raw.timestamp === "string" ? raw.timestamp : "2026-12-06T09:00:00.000Z",
    raw,
  };
}

describe("official workflow progress parsing & merging (c62da Ze/fe/ge/ye)", () => {
  it("preserves index: 0, phaseIndex: 0, state: progress, and camelCase + snake_case wire fields", () => {
    const t0 = Date.parse("2026-12-06T09:00:00.000Z");
    const t1 = Date.parse("2026-12-06T09:00:10.000Z");
    const tasks = parseOfficialTasks([
      msg(
        {
          type: "system",
          subtype: "task_started",
          task_id: "wf-1",
          task_type: "local_workflow",
          description: "Compare Gold vs Local",
          timestamp: "2026-12-06T09:00:00.000Z",
        },
        "s1",
      ),
      msg(
        {
          type: "system",
          subtype: "task_progress",
          task_id: "wf-1",
          timestamp: "2026-12-06T09:00:10.000Z",
          workflow_progress: [
            { type: "workflow_phase", index: 0, title: "Gold" },
            {
              type: "workflow_agent",
              index: 0,
              label: "gold:inspector",
              state: "progress",
              phase_index: 0,
              phase_title: "Gold",
              model: "claude-sonnet-4-6-20260514",
              tokens: 12300,
              duration_ms: 4200,
              started_at: t0,
              last_progress_at: t1,
            },
            {
              type: "workflow_agent",
              index: 1,
              label: "local:ideSelection",
              state: "error",
              phaseIndex: 1,
              phaseTitle: "Local",
              error: "Timed out waiting for selection",
            },
          ],
        },
        "s2",
      ),
    ]);

    expect(tasks).toHaveLength(1);
    const progress = tasks[0]!.workflowProgress!;
    expect(progress).toHaveLength(3);
    expect(progress[0]).toEqual({ type: "workflow_phase", index: 0, title: "Gold" });
    expect(progress[1]).toEqual({
      type: "workflow_agent",
      index: 0,
      label: "gold:inspector",
      state: "progress",
      phaseIndex: 0,
      phaseTitle: "Gold",
      model: "claude-sonnet-4-6-20260514",
      tokens: 12300,
      durationMs: 4200,
      startedAt: t0,
      lastProgressAt: t1,
    });
    expect(progress[2]).toMatchObject({
      type: "workflow_agent",
      index: 1,
      label: "local:ideSelection",
      state: "error",
      phaseIndex: 1,
      phaseTitle: "Local",
      error: "Timed out waiting for selection",
    });
  });

  it("merges incremental workflow_progress updates, preserving startedAt and deduplicating by type:index", () => {
    const initial = normalizeOfficialWorkflowProgress([
      { type: "workflow_phase", index: 0, title: "Gold" },
      { type: "workflow_agent", index: 0, label: "gold:a", state: "start", phaseIndex: 0 },
      { type: "workflow_agent", index: 1, label: "gold:b", state: "progress", phaseIndex: 0 },
    ])!;

    const first = mergeOfficialWorkflowProgress(undefined, initial, 1_000);
    const agent0First = first.find((item) => item.type === "workflow_agent" && item.index === 0);
    const agent1First = first.find((item) => item.type === "workflow_agent" && item.index === 1);
    expect(agent0First?.type === "workflow_agent" && agent0First.startedAt).toBeUndefined();
    expect(agent1First?.type === "workflow_agent" && agent1First.startedAt).toBe(1_000);

    const update = normalizeOfficialWorkflowProgress([
      { type: "workflow_agent", index: 0, label: "gold:a", state: "progress", phaseIndex: 0, tokens: 500 },
      { type: "workflow_agent", index: 1, label: "gold:b", state: "done", phaseIndex: 0, tokens: 2400, durationMs: 3000 },
    ])!;
    const second = mergeOfficialWorkflowProgress(first, update, 5_000);
    expect(second).toHaveLength(3);
    const agent0Second = second.find((item) => item.type === "workflow_agent" && item.index === 0);
    const agent1Second = second.find((item) => item.type === "workflow_agent" && item.index === 1);
    expect(agent0Second?.type === "workflow_agent" && agent0Second.startedAt).toBe(5_000);
    expect(agent1Second?.type === "workflow_agent" && agent1Second.startedAt).toBe(1_000);
    expect(agent1Second?.type === "workflow_agent" && agent1Second.state).toBe("done");
  });

  it("groups Gold/Local/Verify phases emitted before agents, counts stalled + error, and handles unphased fallback", () => {
    const now = 200_000;
    const items: OfficialWorkflowProgressItem[] = [
      { type: "workflow_phase", index: 0, title: "Gold" },
      { type: "workflow_phase", index: 1, title: "Local" },
      { type: "workflow_phase", index: 2, title: "Verify" },
      { type: "workflow_agent", index: 0, label: "gold:a", state: "done", phaseIndex: 0, tokens: 1000, durationMs: 2000 },
      { type: "workflow_agent", index: 1, label: "gold:b", state: "done", phaseIndex: 0, tokens: 1500, durationMs: 3500 },
      { type: "workflow_agent", index: 2, label: "local:a", state: "done", phaseIndex: 1, tokens: 800, durationMs: 1200 },
      { type: "workflow_agent", index: 3, label: "local:ideSelection", state: "error", phaseIndex: 1, error: "Selection timeout" },
      {
        type: "workflow_agent",
        index: 4,
        label: "verify:check",
        state: "progress",
        phaseIndex: 2,
        startedAt: 50_000,
        lastProgressAt: now - OFFICIAL_WORKFLOW_STALL_MS - 1_000,
      },
    ];

    const grouped = groupOfficialWorkflowProgress(items, { now, settled: false })!;
    expect(grouped.phases.map((p) => p.title)).toEqual(["Gold", "Local", "Verify"]);
    expect(grouped.phases[0]!.counts).toMatchObject({ done: 2, error: 0, total: 2 });
    expect(grouped.phases[0]!.status).toBe("done");
    expect(grouped.phases[1]!.counts).toMatchObject({ done: 1, error: 1, total: 2 });
    expect(grouped.phases[1]!.status).toBe("error");
    expect(grouped.phases[2]!.counts).toMatchObject({ running: 1, stalled: 1, total: 1 });
    expect(grouped.phases[2]!.status).toBe("running");
    expect(grouped.counts).toMatchObject({ done: 3, error: 1, running: 1, stalled: 1, total: 5 });
    expect(grouped.totalTokens).toBe(3300);
    expect(effectiveWorkflowAgentState(items[7] as Extract<OfficialWorkflowProgressItem, { type: "workflow_agent" }>, { now })).toBe("stalled");

    const onlyUnphased = groupOfficialWorkflowProgress([
      { type: "workflow_agent", index: 0, label: "solo", state: "done" },
    ])!;
    expect(onlyUnphased.phases).toHaveLength(1);
    expect(onlyUnphased.phases[0]!.index).toBe(OFFICIAL_WORKFLOW_UNPHASED_INDEX);
    expect(onlyUnphased.phases[0]!.title).toBe("Agents");

    const mixedUnphased = groupOfficialWorkflowProgress([
      { type: "workflow_phase", index: 0, title: "Gold" },
      { type: "workflow_agent", index: 0, label: "gold:a", state: "done", phaseIndex: 0 },
      { type: "workflow_agent", index: 1, label: "stray", state: "pending" },
    ])!;
    expect(mixedUnphased.phases.map((p) => p.title)).toEqual(["Gold", "Other agents"]);
  });

  it("formats workflow summary, compact tokens, Claude models, and durations", () => {
    expect(cleanWorkflowSummary('Workflow "Audit" completed')).toBeUndefined();
    expect(cleanWorkflowSummary('Workflow "Audit" completed.')).toBeUndefined();
    expect(cleanWorkflowSummary('Workflow "Audit" failed: tool crashed.')).toBe("Tool crashed.");
    expect(cleanWorkflowSummary('Workflow "Build" failed: step "foo" stopped: exit 1')).toBe('Step "foo" stopped: exit 1');
    expect(cleanWorkflowSummary('Dynamic workflow "Build" stopped: user cancelled')).toBe("User cancelled");
    expect(cleanWorkflowSummary("Same title", "Same title")).toBeUndefined();
    expect(cleanWorkflowSummary("raw failure")).toBe("Raw failure");

    expect(formatCompactWorkflowTokens(420)).toBe("420");
    expect(formatCompactWorkflowTokens(1000)).toBe("1k");
    expect(formatCompactWorkflowTokens(12340)).toBe("12.3k");
    expect(formatCompactWorkflowTokens(999_949)).toBe("999.9k");
    expect(formatCompactWorkflowTokens(999_950)).toBe("1M");
    expect(formatCompactWorkflowTokens(2_500_000)).toBe("2.5M");

    expect(formatOfficialWorkflowModel("claude-opus-4-6-fast-20260514[1m]")).toBe("Opus 4.6 Fast 1M");
    expect(formatOfficialWorkflowModel("claude-sonnet-4-6")).toBe("Sonnet 4.6");
    expect(formatOfficialWorkflowModel("claude-haiku-4-5-20251001")).toBe("Haiku 4.5");
    expect(formatOfficialWorkflowModel("claude-3-5-sonnet-20241022")).toBe("3.5 Sonnet");
    expect(formatOfficialWorkflowModel("custom-model")).toBe("custom-model");
    expect(formatOfficialWorkflowModel(undefined)).toBeNull();

    expect(formatOfficialWorkflowDuration(12_000)).toBe("12s");
    expect(formatOfficialWorkflowDuration((58 * 60 + 54) * 1000)).toBe("58m 54s");
    expect(formatOfficialWorkflowDuration((3600 + 120 + 3) * 1000)).toBe("1h 2m 3s");
  });

  it("filters out workflow_log, primitives, and unknown types without overwriting real agents or creating phantom Other agents", () => {
    expect(
      normalizeOfficialWorkflowProgress([
        { type: "workflow_log", message: "Starting phase 1", lastProgressAt: 1000 },
        null,
        "noise",
        42,
        { type: "unknown_event", index: 0, label: "phantom" },
      ]),
    ).toBeUndefined();

    const tasks = parseOfficialTasks([
      msg(
        {
          type: "system",
          subtype: "task_started",
          task_id: "wf-log-filter",
          task_type: "local_workflow",
          description: "Log filter test",
          timestamp: "2026-12-06T09:00:00.000Z",
        },
        "s1",
      ),
      msg(
        {
          type: "system",
          subtype: "task_progress",
          task_id: "wf-log-filter",
          timestamp: "2026-12-06T09:00:05.000Z",
          workflow_progress: [
            { type: "workflow_phase", index: 0, title: "Gold" },
            { type: "workflow_agent", index: 0, label: "gold:real", state: "done", phaseIndex: 0 },
            { type: "workflow_log", index: 0, message: "Agent 0 finished", lastProgressAt: 5000 },
            { type: "agent", index: 1, label: "gold:alias", state: "done", phaseIndex: 0 },
            { type: "workflow_metric", index: 2, label: "ignored" },
            null,
          ],
        },
        "s2",
      ),
    ]);

    const grouped = groupOfficialWorkflowProgress(tasks[0]!.workflowProgress, { settled: false })!;
    expect(grouped.phases).toHaveLength(1);
    expect(grouped.phases[0]!.title).toBe("Gold");
    expect(grouped.phases[0]!.agents.map((a) => a.label)).toEqual(["gold:real", "gold:alias"]);
    expect(grouped.counts.total).toBe(2);
  });

  it("settles in-flight workflow agents to error on stopped, failed, and completed workflows", () => {
    const rawItems: OfficialWorkflowProgressItem[] = [
      { type: "workflow_phase", index: 0, title: "Build" },
      { type: "workflow_agent", index: 0, label: "a:done", state: "done", phaseIndex: 0 },
      { type: "workflow_agent", index: 1, label: "a:progress", state: "progress", phaseIndex: 0, startedAt: 1000 },
      { type: "workflow_agent", index: 2, label: "a:running", state: "running", phaseIndex: 0 },
      { type: "workflow_agent", index: 3, label: "a:started-tokens", state: "start", phaseIndex: 0, tokens: 120 },
      { type: "workflow_agent", index: 4, label: "a:unstarted", state: "start", phaseIndex: 0 },
      { type: "workflow_agent", index: 5, label: "a:pending", state: "pending", phaseIndex: 0 },
      { type: "workflow_agent", index: 6, label: "a:existing-err", state: "running", phaseIndex: 0, error: "Custom error" },
    ];

    expect(settleOfficialWorkflowProgress(rawItems, "running")).toBe(rawItems);

    const stopped = settleOfficialWorkflowProgress(rawItems, "stopped");
    expect(stopped[1]).toMatchObject({ state: "done" });
    expect(stopped[2]).toMatchObject({ state: "error", error: "Stopped before completion" });
    expect(stopped[3]).toMatchObject({ state: "error", error: "Stopped before completion" });
    expect(stopped[4]).toMatchObject({ state: "error", error: "Stopped before completion" });
    expect(stopped[5]).toMatchObject({ state: "start" });
    expect(stopped[6]).toMatchObject({ state: "pending" });
    expect(stopped[7]).toMatchObject({ state: "error", error: "Custom error" });

    // Stable reference when already settled
    expect(settleOfficialWorkflowProgress(stopped, "stopped")).toBe(stopped);

    // Also applied automatically in parseOfficialTasks for non-running workflows
    const tasks = parseOfficialTasks([
      msg(
        {
          type: "system",
          subtype: "task_progress",
          task_id: "wf-ended",
          timestamp: "2026-12-06T09:00:05.000Z",
          workflow_progress: [
            { type: "workflow_agent", index: 0, label: "worker:1", state: "progress" },
          ],
        },
        "p1",
      ),
      msg(
        {
          type: "system",
          subtype: "task_notification",
          task_id: "wf-ended",
          status: "failed",
          summary: 'Workflow "Nightly" failed: timeout',
          timestamp: "2026-12-06T09:00:20.000Z",
        },
        "n1",
      ),
    ]);
    expect(tasks[0]!.workflowProgress?.[0]).toMatchObject({
      type: "workflow_agent",
      state: "error",
      error: "Workflow ended before completion",
    });
  });

  it("infers local_workflow taskType from Dynamic/Background workflow summaries and workflowProgress without task_started", () => {
    const tasks = parseOfficialTasks([
      msg(
        {
          type: "system",
          subtype: "task_notification",
          task_id: "wf-dyn",
          status: "completed",
          summary: 'Dynamic workflow "Parity Check" completed',
          timestamp: "2026-12-06T09:01:00.000Z",
        },
        "d1",
      ),
      msg(
        {
          type: "system",
          subtype: "task_notification",
          task_id: "wf-bg",
          status: "stopped",
          summary: 'Background workflow "Nightly Sync" stopped',
          timestamp: "2026-12-06T09:02:00.000Z",
        },
        "d2",
      ),
      msg(
        {
          type: "system",
          subtype: "task_progress",
          task_id: "wf-progress-only",
          timestamp: "2026-12-06T09:03:00.000Z",
          workflow_progress: [
            { type: "workflow_phase", index: 0, title: "Init" },
          ],
        },
        "d3",
      ),
    ]);

    const byId = new Map(tasks.map((t) => [t.taskId, t]));
    expect(byId.get("wf-dyn")).toMatchObject({
      taskType: "local_workflow",
      description: "Parity Check",
    });
    expect(byId.get("wf-bg")).toMatchObject({
      taskType: "local_workflow",
      description: "Nightly Sync",
    });
    expect(byId.get("wf-progress-only")).toMatchObject({
      taskType: "local_workflow",
    });
  });

  it("does not stamp startedAt onto pending or start agents in mergeOfficialWorkflowProgress", () => {
    const items = normalizeOfficialWorkflowProgress([
      { type: "workflow_agent", index: 0, label: "a:pending", state: "pending" },
      { type: "workflow_agent", index: 1, label: "a:start", state: "start" },
      { type: "workflow_agent", index: 2, label: "a:progress", state: "progress" },
    ])!;
    const merged = mergeOfficialWorkflowProgress(undefined, items, 9_000);
    expect(merged[0]).toMatchObject({ state: "pending" });
    expect((merged[0] as Extract<OfficialWorkflowProgressItem, { type: "workflow_agent" }>).startedAt).toBeUndefined();
    expect((merged[1] as Extract<OfficialWorkflowProgressItem, { type: "workflow_agent" }>).startedAt).toBeUndefined();
    expect((merged[2] as Extract<OfficialWorkflowProgressItem, { type: "workflow_agent" }>).startedAt).toBe(9_000);
  });

  it("extracts non-empty contents before empty stdout and settles backfilled outputFile progress", () => {
    const payload = JSON.stringify({
      workflowProgress: [
        { type: "workflow_log", message: "skip me" },
        { type: "workflow_phase", index: 0, title: "Verify" },
        { type: "workflow_agent", index: 0, label: "verify:1", state: "progress", phaseIndex: 0 },
      ],
    });
    expect(extractWorkflowOutputText({ stdout: "", contents: payload })).toBe(payload);
    expect(extractWorkflowOutputText({ contents: "", content: "", stdout: "ok" })).toBe("ok");
    expect(extractWorkflowOutputText({ contents: "", text: "fallback-text" })).toBe("fallback-text");
    expect(extractWorkflowOutputText({ stdout: "", contents: "" })).toBeNull();

    const settled = parseWorkflowOutputBackfill({ stdout: "", contents: payload }, "completed");
    expect(settled).toHaveLength(2);
    expect(settled?.[0]).toEqual({ type: "workflow_phase", index: 0, title: "Verify" });
    expect(settled?.[1]).toMatchObject({
      type: "workflow_agent",
      label: "verify:1",
      state: "error",
      error: "Workflow ended before completion",
    });
  });

  it("deduplicates duplicate type:index items on first task_progress event and in parseWorkflowOutputBackfill", () => {
    const firstBatch = normalizeOfficialWorkflowProgress([
      { type: "workflow_phase", index: 0, title: "Draft" },
      { type: "workflow_phase", index: 0, title: "Final" },
      { type: "workflow_agent", index: 0, label: "worker:a", state: "progress", phaseIndex: 0, tokens: 100 },
      { type: "workflow_agent", index: 0, label: "worker:a", state: "done", phaseIndex: 0, tokens: 450, durationMs: 2000 },
    ])!;
    const mergedFirst = mergeOfficialWorkflowProgress(undefined, firstBatch, 7_000);
    expect(mergedFirst).toHaveLength(2);
    expect(mergedFirst[0]).toEqual({ type: "workflow_phase", index: 0, title: "Final" });
    expect(mergedFirst[1]).toMatchObject({
      type: "workflow_agent",
      index: 0,
      state: "done",
      tokens: 450,
      durationMs: 2000,
      startedAt: 7_000,
    });

    const dupPayload = JSON.stringify({
      workflowProgress: [
        { type: "workflow_phase", index: 0, title: "Build" },
        { type: "workflow_agent", index: 0, label: "a:1", state: "progress", phaseIndex: 0 },
        { type: "workflow_agent", index: 0, label: "a:1", state: "done", phaseIndex: 0, tokens: 900 },
        { type: "workflow_agent", index: 1, label: "a:2", state: "running", phaseIndex: 0 },
      ],
    });
    const backfilled = parseWorkflowOutputBackfill(dupPayload, "completed");
    expect(backfilled).toHaveLength(3);
    expect(backfilled?.[1]).toMatchObject({ index: 0, state: "done", tokens: 900 });
    expect(backfilled?.[2]).toMatchObject({ index: 1, state: "error", error: "Workflow ended before completion" });
  });

  it("preserves explicit workflow_phase titles like 'Phase 1: Build' over agent phaseTitle while replacing synthetic placeholders", () => {
    const grouped = groupOfficialWorkflowProgress([
      { type: "workflow_phase", index: 0, title: "Phase 1: Build" },
      { type: "workflow_agent", index: 0, label: "a:0", state: "done", phaseIndex: 0, phaseTitle: "Overwriting Agent Title" },
      { type: "workflow_agent", index: 1, label: "a:1", state: "done", phaseIndex: 1 },
      { type: "workflow_agent", index: 2, label: "a:2", state: "done", phaseIndex: 1, phaseTitle: "Test" },
      { type: "workflow_agent", index: 3, label: "a:3", state: "done", phaseIndex: 2, phaseTitle: "Agent Label" },
      { type: "workflow_phase", index: 2, title: "Phase 3: Verify" },
    ])!;
    expect(grouped.phases.map((p) => p.title)).toEqual([
      "Phase 1: Build",
      "Test",
      "Phase 3: Verify",
    ]);
  });

  it("clamps negative tokens and durationMs to 0 in normalizeOfficialWorkflowProgress", () => {
    const normalized = normalizeOfficialWorkflowProgress([
      {
        type: "workflow_agent",
        index: 0,
        label: "neg",
        state: "done",
        tokens: -500,
        duration_ms: -1200,
      },
    ])!;
    expect(normalized).toHaveLength(1);
    expect(normalized[0]).toMatchObject({
      type: "workflow_agent",
      tokens: 0,
      durationMs: 0,
    });
  });
});

describe("OfficialWorkflowTaskCard rendering (cd5a31703 I0e/j0e/k0e/A0e/p1)", () => {
  const sampleProgress: OfficialWorkflowProgressItem[] = [
    { type: "workflow_phase", index: 0, title: "Gold" },
    { type: "workflow_phase", index: 1, title: "Local" },
    { type: "workflow_phase", index: 2, title: "Verify" },
    {
      type: "workflow_agent",
      index: 0,
      label: "gold:inspector",
      state: "done",
      phaseIndex: 0,
      model: "claude-sonnet-4-6",
      tokens: 12300,
      durationMs: 45_000,
    },
    {
      type: "workflow_agent",
      index: 1,
      label: "local:ideSelection",
      state: "error",
      phaseIndex: 1,
      model: "claude-opus-4-6-fast[1m]",
      error: "Selection handle unavailable",
    },
    {
      type: "workflow_agent",
      index: 2,
      label: "verify:diff",
      state: "progress",
      phaseIndex: 2,
      model: "claude-haiku-4-5",
      startedAt: 100_000,
      lastProgressAt: 110_000,
    },
  ];

  it("renders phases, done/total counts, dot matrix cells, and hides raw JSON task.result on completed workflows", () => {
    const task: OfficialBackgroundTask = {
      taskId: "wf-done",
      taskType: "local_workflow",
      index: 0,
      status: "completed",
      description: "Epitaxy parity audit",
      summary: 'Workflow "Epitaxy parity audit" completed',
      result: '{"rawSecretJsonKey": "should-never-appear-in-pre"}',
      usage: { durationMs: 125_000, totalTokens: 48_200, toolUses: 10 },
      workflowProgress: sampleProgress.map((item) =>
        item.type === "workflow_agent" && item.index === 2
          ? { ...item, state: "done", durationMs: 15_000 }
          : item,
      ),
    };

    const html = renderToStaticMarkup(
      createElement(OfficialWorkflowTaskCard, {
        nowMs: 120_000,
        sessionId: "sess-1",
        task,
      }),
    );

    expect(html).toContain('data-official-source="cd5a31703-B4nKQMBN.js:I0e"');
    expect(html).toContain("Gold");
    expect(html).toContain("Local");
    expect(html).toContain("Verify");
    expect(html).toContain("1/1");
    expect(html).toContain("0/1");
    expect(html).toContain("epitaxy-agent-cell--done");
    expect(html).toContain("epitaxy-agent-cell--error");
    expect(html).toContain("48.2k");
    expect(html).toContain("2m 5s");
    expect(html).not.toContain("rawSecretJsonKey");
    expect(html).not.toContain("<pre");
    expect(html).not.toContain('role="region"');
  });

  it("expands phases with agents by default when running and renders table columns, formatted models, live time, and red Error badge", () => {
    const task: OfficialBackgroundTask = {
      taskId: "wf-run",
      taskType: "local_workflow",
      index: 0,
      status: "running",
      description: "Live parity run",
      startedAt: 90_000,
      workflowProgress: sampleProgress,
    };

    const html = renderToStaticMarkup(
      createElement(OfficialWorkflowTaskCard, {
        nowMs: 112_000,
        onStop: () => undefined,
        sessionId: "sess-1",
        task,
      }),
    );

    expect(html).toContain("Stop this workflow");
    expect(html).toContain("epitaxy-agent-cell--running");
    expect(html).toContain("epitaxy-agent-cell--ghost");
    expect(html).toContain("Agent");
    expect(html).toContain("Model");
    expect(html).toContain("Tokens");
    expect(html).toContain("Time");
    expect(html).toContain("Sonnet 4.6");
    expect(html).toContain("Haiku 4.5");
    expect(html).toContain("12.3k");
    expect(html).toContain("12s");
    expect(html).toContain("text-danger");
    expect(html).toContain(">Error</button>");
    expect(html).not.toContain('title="Selection handle unavailable"');
    expect(html).not.toContain("border-border");
  });

  it("renders cleaned error box only when failed or stopped", () => {
    const failedTask: OfficialBackgroundTask = {
      taskId: "wf-fail",
      taskType: "local_workflow",
      index: 0,
      status: "failed",
      description: "Nightly audit",
      summary: 'Workflow "Nightly audit" failed: sandbox exited with code 1.',
      workflowProgress: sampleProgress,
    };

    const html = renderToStaticMarkup(
      createElement(OfficialWorkflowTaskCard, {
        nowMs: 120_000,
        sessionId: "sess-1",
        task: failedTask,
      }),
    );

    expect(html).toContain('role="region"');
    expect(html).toContain("Sandbox exited with code 1");
    expect(html).not.toContain('Workflow "Nightly audit" failed:');
  });

  it("omits duplicate data-task-id on card root, falls back when usage.durationMs or usage.totalTokens === 0, and renders clean Popover trigger for agent error", () => {
    const completedZeroUsageTask: OfficialBackgroundTask = {
      taskId: "wf-zero-dur",
      taskType: "local_workflow",
      index: 0,
      status: "completed",
      description: "Fallback duration check",
      startedAt: 10_000,
      completedAt: 52_000,
      usage: { durationMs: 0, totalTokens: 0, toolUses: 1 },
      workflowProgress: sampleProgress,
    };

    const completedHtml = renderToStaticMarkup(
      createElement(OfficialWorkflowTaskCard, {
        nowMs: 120_000,
        sessionId: "sess-1",
        task: completedZeroUsageTask,
      }),
    );

    expect(completedHtml).not.toContain('data-task-id="wf-zero-dur"');
    expect(completedHtml).toContain("42s");
    expect(completedHtml).toContain("12.3k tokens");

    const runningWithErrorHtml = renderToStaticMarkup(
      createElement(OfficialWorkflowTaskCard, {
        nowMs: 112_000,
        sessionId: "sess-1",
        task: {
          ...completedZeroUsageTask,
          status: "running",
        },
      }),
    );

    expect(runningWithErrorHtml).toMatch(/<button[^>]*class="[^"]*text-danger[^"]*"[^>]*>Error<\/button>/);
    expect(runningWithErrorHtml).not.toContain('title="Selection handle unavailable"');
    expect(runningWithErrorHtml).not.toContain('aria-label="Selection handle unavailable"');
    expect(runningWithErrorHtml).not.toContain("border-border");
  });
});
