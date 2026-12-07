/**
 * Official cd5a31703-B4nKQMBN.js `I0e`/`j0e`/`k0e`/`A0e`/`p1`/`m1` — Tasks side-pane workflow card (2.31226.1).
 */
import { Popover } from "@base-ui-components/react/popover";
import { type CSSProperties, memo, useEffect, useMemo, useState } from "react";
import type { LocalSessionsBridge } from "../../../adapters/desktopBridge";
import { useI18nText } from "../../../i18n/footerMenuMessages";
import { Icon } from "../../../shell/icons";
import { SIDE_PANE_EMPTY_MESSAGES } from "../officialCodeChromeMessages";
import { OfficialButton } from "../OfficialEpitaxyComponents";
import {
  cleanWorkflowSummary,
  effectiveWorkflowAgentState,
  formatCompactWorkflowTokens,
  formatOfficialWorkflowDuration,
  formatOfficialWorkflowModel,
  groupOfficialWorkflowProgress,
  mergeOfficialWorkflowProgress,
  normalizeOfficialWorkflowProgress,
  OFFICIAL_WORKFLOW_UNPHASED_INDEX,
  settleOfficialWorkflowProgress,
  type OfficialBackgroundTask,
  type OfficialTaskStatus,
  type OfficialWorkflowAgentEffectiveState,
  type OfficialWorkflowAgentItem,
  type OfficialWorkflowCounts,
  type OfficialWorkflowPhaseGroup,
  type OfficialWorkflowPhaseStatus,
  type OfficialWorkflowProgressItem,
} from "./officialTasksAndPlan";

type WorkflowMatrixCellState = OfficialWorkflowAgentEffectiveState | "ghost";

const CELL_SIZE = 6;
const CELL_GAP = 2;
const PULSE_BASE_SEC = 2.4;
const PULSE_SPREAD_SEC = 1.4;

const CELL_CLASS_BY_STATE: Record<WorkflowMatrixCellState, string> = {
  done: "epitaxy-agent-cell--done",
  running: "epitaxy-agent-cell--running",
  stalled: "epitaxy-agent-cell--stalled",
  error: "epitaxy-agent-cell--error",
  pending: "epitaxy-agent-cell--pending",
  ghost: "epitaxy-agent-cell--ghost",
};

const AGENT_STATE_LABELS: Record<OfficialWorkflowAgentEffectiveState, string> = {
  done: "Done",
  running: "Running",
  stalled: "Stalled",
  error: "Failed",
  pending: "Queued",
};

const PHASE_STATUS_LABELS: Record<OfficialWorkflowPhaseStatus, string> = {
  pending: "Pending",
  running: "Running",
  done: "Done",
  error: "Error",
  notRun: "Not run",
};

const EMPTY_PHASE_MESSAGES: Record<OfficialTaskStatus, string> = {
  running: "No agents have started yet",
  completed: "No agents ran in this phase",
  stopped: "Stopped before any agents started",
  failed: "Failed before any agents started",
};

const AGENT_TABLE_GRID_CLASS =
  "grid-cols-[calc(0.75rem*var(--cds-rem-scale,1))_minmax(auto,1fr)_minmax(0,max-content)_minmax(2.5625rem,max-content)_minmax(3.5rem,max-content)] @max-[19.875rem]/agents:grid-cols-[calc(0.75rem*var(--cds-rem-scale,1))_minmax(auto,1fr)_minmax(0,max-content)_minmax(3.5rem,max-content)] @max-[16.8125rem]/agents:grid-cols-[calc(0.75rem*var(--cds-rem-scale,1))_minmax(0,1fr)_minmax(3.5rem,max-content)]";

const HIDE_TOKENS_CLASS = "@max-[19.875rem]/agents:hidden";
const HIDE_AGENT_HEADER_CLASS = "@max-[16.8125rem]/agents:hidden";
const SR_ONLY_AGENT_CELL_CLASS = "@max-[16.8125rem]/agents:sr-only";
const ERROR_COL_SPAN_CLASS = "col-span-3 @max-[19.875rem]/agents:col-span-2";

function agentPulseStyle(index: number): CSSProperties {
  const phase = (index * 0.61803398875) % 1;
  const dur = PULSE_BASE_SEC + ((index * 0.7548776662) % 1) * PULSE_SPREAD_SEC;
  return {
    "--epitaxy-pulse-dur": `${dur.toFixed(2)}s`,
    "--epitaxy-pulse-delay": `${(-phase * dur).toFixed(2)}s`,
  } as CSSProperties;
}

function matrixSummaryLabel(counts: OfficialWorkflowCounts): string {
  if (counts.total === 0) return "Waiting for agents to start";
  const running = Math.max(0, counts.running - counts.stalled);
  return `${counts.done} of ${counts.total} agents done, ${running} running, ${counts.stalled} stalled, ${counts.error} failed`;
}

export function extractWorkflowOutputText(result: unknown): string | null {
  if (typeof result === "string") return result.length > 0 ? result : null;
  if (!result || typeof result !== "object") return null;
  const record = result as Record<string, unknown>;
  for (const key of ["contents", "content", "stdout", "text"] as const) {
    const value = record[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return null;
}

/** Official cd5a31703 `F0e` — parse & settle completed `<taskId>.output` workflowProgress JSON. */
export function parseWorkflowOutputBackfill(
  result: unknown,
  status: OfficialTaskStatus,
): OfficialWorkflowProgressItem[] | undefined {
  const rawText = extractWorkflowOutputText(result);
  if (!rawText) return undefined;
  try {
    const parsed = JSON.parse(rawText) as { workflowProgress?: unknown };
    const normalized = normalizeOfficialWorkflowProgress(parsed?.workflowProgress);
    if (!normalized?.length) return undefined;
    const deduped = mergeOfficialWorkflowProgress(undefined, normalized);
    return settleOfficialWorkflowProgress(deduped, status);
  } catch {
    return undefined;
  }
}

function phaseTitleTone(phase: OfficialWorkflowPhaseGroup, isRunning: boolean, expanded: boolean): string {
  if (!isRunning) return "text-muted";
  if (phase.status === "error") return "text-danger";
  if (phase.status === "running") {
    return phase.counts.stalled > 0 ? "text-warning" : "text-secondary";
  }
  return expanded ? "text-primary" : "text-secondary";
}

export type OfficialWorkflowTaskCardProps = {
  bridge?: LocalSessionsBridge;
  nowMs: number;
  onStop?: (taskId: string) => void;
  sessionId: string;
  task: OfficialBackgroundTask;
};

export const OfficialWorkflowTaskCard = memo(function OfficialWorkflowTaskCard({
  bridge,
  nowMs,
  onStop,
  sessionId,
  task,
}: OfficialWorkflowTaskCardProps) {
  const emptyText = useI18nText(SIDE_PANE_EMPTY_MESSAGES);
  const backfillKey = `${sessionId}\0${task.taskId}\0${task.outputFile ?? ""}\0${task.status}`;
  const [backfillState, setBackfillState] = useState<
    { key: string; items: OfficialWorkflowProgressItem[] } | undefined
  >(undefined);

  const shouldBackfill =
    task.status === "completed"
    && Boolean(task.outputFile)
    && Boolean(bridge?.readFileAtCwd);

  useEffect(() => {
    setBackfillState(undefined);
    if (!shouldBackfill || !task.outputFile || !bridge?.readFileAtCwd) return;
    let cancelled = false;
    void bridge
      .readFileAtCwd(sessionId, task.outputFile)
      .then((result) => {
        if (cancelled) return;
        const settled = parseWorkflowOutputBackfill(result, task.status);
        if (settled?.length) {
          setBackfillState({ key: backfillKey, items: settled });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [backfillKey, bridge, sessionId, shouldBackfill, task.outputFile, task.status]);

  const backfillProgress = backfillState?.key === backfillKey ? backfillState.items : undefined;
  const progress = backfillProgress?.length
    ? backfillProgress
    : task.workflowProgress?.length
      ? task.workflowProgress
      : undefined;
  const isRunning = task.status === "running";
  const liveNow = isRunning ? nowMs : undefined;

  const grouped = useMemo(
    () =>
      groupOfficialWorkflowProgress(progress, {
        now: liveNow,
        settled: !isRunning,
      }),
    [progress, isRunning, liveNow],
  );

  const cleanedSummary = cleanWorkflowSummary(task.summary, task.description);

  const durationMs =
    isRunning && task.startedAt !== undefined
      ? Math.max(0, nowMs - task.startedAt)
      : task.usage?.durationMs
        ? task.usage.durationMs
        : task.startedAt !== undefined && task.completedAt !== undefined
          ? Math.max(0, task.completedAt - task.startedAt)
          : undefined;
  const durationText = durationMs !== undefined ? formatOfficialWorkflowDuration(durationMs) : null;

  const totalTokens = task.usage?.totalTokens || grouped?.totalTokens || 0;
  const statusLabel =
    task.status === "completed"
      ? emptyText.completed
      : task.status === "failed"
        ? emptyText.failed
        : emptyText.stopped;

  const showSecondMetaRow = (grouped !== undefined && grouped.counts.total > 0) || totalTokens > 0;
  const showErrorOrStoppedBox = (task.status === "failed" || task.status === "stopped") && Boolean(cleanedSummary);
  const errorBoxHeading = task.status === "failed" ? "Error" : emptyText.stopped;

  return (
    <div
      className="flex flex-col gap-[24px] rounded-lg bg-alpha-1 p-md pb-lg text-pretty"
      data-official-source="cd5a31703-B4nKQMBN.js:I0e"
    >
      <span className="min-w-0 flex flex-col gap-[12px] select-none">
        <span className="flex flex-col gap-1.25">
          <span className="flex items-start gap-sm">
            <span
              className={`flex-1 min-w-0 text-body break-words text-balance ${
                isRunning ? "text-primary epitaxy-text-shine" : "text-muted"
              }`}
            >
              {task.description}
            </span>
            {isRunning && onStop ? (
              <OfficialButton
                ariaLabel="Stop this workflow"
                className="min-w-[44px] justify-center shrink-0"
                onClick={() => onStop(task.taskId)}
                size="small"
                variant="contained"
              >
                {emptyText.stop}
              </OfficialButton>
            ) : !isRunning && durationText ? (
              <span
                className="shrink-0 pr-0.75 text-footnote text-muted tabular-nums"
                style={{ lineHeight: "var(--cds-leading-body)" }}
              >
                {durationText}
              </span>
            ) : null}
          </span>

          <span className="contents text-footnote text-muted [overflow-wrap:anywhere]">
            <span className="flex flex-wrap items-baseline gap-x-sm gap-y-0.75">
              <span className={isRunning ? "text-secondary" : undefined}>Workflow</span>
              {!isRunning ? (
                <span className={task.status === "failed" ? "text-danger" : undefined}>{statusLabel}</span>
              ) : null}
              {isRunning && durationText ? <span className="tabular-nums">{durationText}</span> : null}
            </span>

            {showSecondMetaRow ? (
              <span className="flex flex-wrap items-baseline gap-x-sm gap-y-0.75">
                {grouped && grouped.counts.total > 0 ? (
                  <WorkflowAgentCount counts={grouped.counts} muted={!isRunning} />
                ) : null}
                {totalTokens > 0 ? (
                  <span>
                    {isRunning ? (
                      <span className="text-secondary">{formatCompactWorkflowTokens(totalTokens)}</span>
                    ) : (
                      formatCompactWorkflowTokens(totalTokens)
                    )}
                    {" tokens"}
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        </span>

        {showErrorOrStoppedBox && cleanedSummary ? (
          <span
            className={`flex flex-col gap-1 rounded p-md pt-[7px] ${task.status === "failed" ? "" : "bg-alpha-1"}`}
            style={
              task.status === "failed"
                ? { background: "color-mix(in srgb, var(--cds-fill-danger) 8%, transparent)" }
                : undefined
            }
          >
            <span className={`text-footnote ${task.status === "failed" ? "text-danger" : "text-muted"}`}>
              {errorBoxHeading}
            </span>
            <span
              role="region"
              aria-label={errorBoxHeading}
              tabIndex={0}
              className="block max-h-[120px] overflow-y-auto rounded-sm text-footnote text-secondary whitespace-pre-wrap break-words select-text focus-visible:outline-hidden hide-focus-ring focus-visible:shadow-focus"
              style={{ lineHeight: "var(--cds-leading-body)" }}
            >
              {cleanedSummary}
            </span>
          </span>
        ) : null}
      </span>

      {grouped && grouped.phases.length > 0 ? (
        <div className="flex flex-col gap-xs">
          <span className={`text-footnote-medium ${isRunning ? "text-primary" : "text-muted"}`}>Phases</span>
          <ul role="list" className="flex flex-col">
            {grouped.phases.map((phase) => (
              <WorkflowPhaseRow
                key={`${task.taskId}:${phase.index}`}
                anticipate={isRunning && phase.status !== "done"}
                nowMs={isRunning ? nowMs : 0}
                phase={phase}
                workflowStatus={task.status}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
});

/** Official cd5a31703 `m1` — `{n} agent` / `{n} agents` with active count accent. */
export function WorkflowAgentCount({ counts, muted }: { counts: OfficialWorkflowCounts; muted: boolean }) {
  return (
    <span className="whitespace-nowrap">
      {muted ? counts.total : <span className="text-secondary">{counts.total}</span>}
      {counts.total === 1 ? " agent" : " agents"}
    </span>
  );
}

/** Official cd5a31703 `p1` — 6x6px status dot matrix (fixed-column or auto-wrap) with deterministic pulse stagger. */
export const WorkflowAgentMatrix = memo(function WorkflowAgentMatrix({
  agents,
  anticipate = false,
  cols = 16,
  counts,
  maxRows = 8,
  wrap = false,
}: {
  agents: Array<{ label: string; state: OfficialWorkflowAgentEffectiveState }>;
  anticipate?: boolean;
  cols?: number;
  counts: OfficialWorkflowCounts;
  maxRows?: number;
  wrap?: boolean;
}) {
  const summary = matrixSummaryLabel(counts);
  const gridStyle: CSSProperties = wrap
    ? {
        gridTemplateColumns: `repeat(auto-fill, ${CELL_SIZE}px)`,
        gap: CELL_GAP,
        maxHeight: maxRows * (CELL_SIZE + CELL_GAP) - CELL_GAP,
      }
    : {
        gridTemplateColumns: `repeat(${cols}, ${CELL_SIZE}px)`,
        gap: CELL_GAP,
      };

  return (
    <span
      role="img"
      aria-label={summary}
      className={wrap ? "grid w-full overflow-hidden" : "grid w-fit"}
      style={gridStyle}
    >
      {agents.map((agent, idx) => {
        const stateText = AGENT_STATE_LABELS[agent.state];
        const cellTitle = agent.label ? `${agent.label} · ${stateText}` : stateText;
        return (
          <span
            key={idx}
            data-cell={idx}
            title={cellTitle}
            className={`epitaxy-agent-cell shrink-0 rounded-xs ${CELL_CLASS_BY_STATE[agent.state]}`}
            style={{
              width: CELL_SIZE,
              height: CELL_SIZE,
              ...(agent.state === "running" ? agentPulseStyle(idx) : undefined),
            }}
          />
        );
      })}
      {anticipate ? (
        <span
          data-cell="ghost"
          title="More agents may appear"
          className={`epitaxy-agent-cell shrink-0 rounded-xs ${CELL_CLASS_BY_STATE.ghost}`}
          style={{ width: CELL_SIZE, height: CELL_SIZE }}
        />
      ) : null}
    </span>
  );
});

/** Official cd5a31703 `j0e` — collapsible workflow phase row with dot matrix + expandable agent table. */
const WorkflowPhaseRow = memo(function WorkflowPhaseRow({
  anticipate,
  nowMs,
  phase,
  workflowStatus,
}: {
  anticipate: boolean;
  nowMs: number;
  phase: OfficialWorkflowPhaseGroup;
  workflowStatus: OfficialTaskStatus;
}) {
  const isRunning = workflowStatus === "running";
  const liveNow = isRunning ? nowMs : undefined;
  const [expandedOverride, setExpandedOverride] = useState<boolean | null>(null);
  const expanded = expandedOverride ?? (isRunning && phase.counts.total > 0);
  const hasAgents = phase.counts.total > 0;

  const phaseAgentsWithState = useMemo(
    () =>
      phase.agents.map((agent) => ({
        label: agent.label,
        state: effectiveWorkflowAgentState(agent, liveNow !== undefined ? { now: liveNow } : undefined),
      })),
    [phase.agents, liveNow],
  );

  const statusText = PHASE_STATUS_LABELS[phase.status];
  const agentProgressPhrase =
    phase.counts.total === 0
      ? ""
      : `${phase.counts.done} of ${phase.counts.total} ${phase.counts.total === 1 ? "agent" : "agents"} done`;
  const ariaLabel =
    phase.index === OFFICIAL_WORKFLOW_UNPHASED_INDEX
      ? `${phase.title}, ${statusText}, ${agentProgressPhrase}`
      : `Phase: ${phase.title}, ${statusText}${agentProgressPhrase ? `, ${agentProgressPhrase}` : ""}`;

  const titleTone = phaseTitleTone(phase, isRunning, expanded);
  const titleShine = isRunning && phase.status === "running" && phase.counts.stalled === 0;

  return (
    <li className={`flex flex-col gap-sm ${expanded ? "pb-lg" : ""}`}>
      <button
        type="button"
        onClick={() => setExpandedOverride(!expanded)}
        aria-expanded={expanded}
        aria-label={ariaLabel}
        className={`w-full rounded-sm px-md pt-xs text-left focus-visible:outline-hidden hide-focus-ring focus-visible:shadow-focus ${
          expanded ? "bg-alpha-1" : "hover:bg-fill-ghost-hover"
        } ${hasAgents ? "pb-md" : "pb-sm"}`}
      >
        <span className="flex w-full flex-col gap-xs text-footnote">
          <span className="flex w-full items-start">
            <span className="flex min-w-0 flex-1 items-start gap-sm">
              <span className="flex min-h-5 min-w-0 flex-1 items-center">
                <span
                  className={`min-w-0 break-words text-balance ${titleTone}${
                    titleShine ? " epitaxy-text-shine" : ""
                  }`}
                >
                  {phase.title}
                </span>
              </span>
              {hasAgents ? (
                <span className="flex min-h-5 shrink-0 items-center tabular-nums text-muted">
                  {`${phase.counts.done}/${phase.counts.total}`}
                </span>
              ) : null}
              <span className="flex min-h-5 w-[16px] shrink-0 items-center justify-center">
                <Icon
                  name="CaretRight"
                  size="sm"
                  className={`text-muted transition-transform duration-fast motion-reduce:transition-none ${
                    expanded ? "rotate-90" : ""
                  }`}
                />
              </span>
            </span>
          </span>

          {hasAgents ? (
            <span className="block pr-[calc(16px+var(--cds-gap-xs))]">
              <WorkflowAgentMatrix
                agents={phaseAgentsWithState}
                anticipate={anticipate}
                cols={16}
                counts={phase.counts}
              />
            </span>
          ) : null}
        </span>
      </button>

      {expanded ? (
        <WorkflowPhaseAgentList agents={phase.agents} nowMs={isRunning ? nowMs : 0} taskStatus={workflowStatus} />
      ) : null}
    </li>
  );
});

/** Official cd5a31703 `k0e` — responsive `@container/agents` Agent | Model | Tokens | Time table. */
function WorkflowPhaseAgentList({
  agents,
  nowMs,
  taskStatus,
}: {
  agents: OfficialWorkflowAgentItem[];
  nowMs: number;
  taskStatus: OfficialTaskStatus;
}) {
  if (agents.length === 0) {
    return <div className="pl-md text-footnote text-muted">{EMPTY_PHASE_MESSAGES[taskStatus]}</div>;
  }

  const taskIsRunning = taskStatus === "running";
  return (
    <div className="@container/agents px-md">
      <div
        className={`relative grid items-center gap-x-sm gap-y-1 text-footnote ${AGENT_TABLE_GRID_CLASS}`}
        style={{ gridTemplateRows: "auto", gridAutoRows: "16px" }}
      >
        <span />
        <span className={`whitespace-nowrap text-muted ${HIDE_AGENT_HEADER_CLASS}`}>Agent</span>
        <span className="truncate text-muted">Model</span>
        <span className={`text-right text-muted ${HIDE_TOKENS_CLASS}`}>Tokens</span>
        <span className="text-right text-muted">Time</span>
        <ul role="list" className="contents">
          {agents.map((agent) => (
            <WorkflowAgentRow key={agent.index} agent={agent} nowMs={nowMs} taskIsRunning={taskIsRunning} />
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Official cd5a31703 `A0e` — single agent row inside phase table. */
const WorkflowAgentRow = memo(function WorkflowAgentRow({
  agent,
  nowMs,
  taskIsRunning,
}: {
  agent: OfficialWorkflowAgentItem;
  nowMs: number;
  taskIsRunning: boolean;
}) {
  const isDone = agent.state === "done";
  const modelLabel = formatOfficialWorkflowModel(agent.model);
  const isLiveTiming =
    taskIsRunning
    && (agent.state === "progress" || agent.state === "running" || agent.state === "start")
    && agent.startedAt !== undefined;
  const timeText = isLiveTiming && agent.startedAt !== undefined
    ? formatOfficialWorkflowDuration(Math.max(0, nowMs - agent.startedAt))
    : agent.durationMs !== undefined
      ? formatOfficialWorkflowDuration(agent.durationMs)
      : null;

  return (
    <li role="listitem" className={`contents ${isDone || !taskIsRunning ? "text-muted" : "text-secondary"}`}>
      <span className="flex items-center">
        {isDone ? <Icon name="Check" size="xs" /> : null}
      </span>
      <span className={`truncate ${SR_ONLY_AGENT_CELL_CLASS}`} title={agent.label}>
        {agent.label}
      </span>
      {agent.error ? (
        <WorkflowAgentErrorPopover error={agent.error} />
      ) : (
        <>
          <span className="truncate" title={modelLabel ?? undefined}>
            {modelLabel}
          </span>
          <span className={`whitespace-nowrap text-right tabular-nums ${HIDE_TOKENS_CLASS}`}>
            {agent.tokens ? formatCompactWorkflowTokens(agent.tokens) : null}
          </span>
          <span className="whitespace-nowrap text-right tabular-nums">{timeText}</span>
        </>
      )}
    </li>
  );
});

function WorkflowAgentErrorPopover({ error }: { error: string }) {
  return (
    <span className={`flex justify-end ${ERROR_COL_SPAN_CLASS}`}>
      <Popover.Root>
        <Popover.Trigger
          openOnHover
          delay={150}
          closeDelay={150}
          className="cursor-default text-danger focus-visible:outline-hidden hide-focus-ring focus-visible:shadow-focus"
        >
          Error
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            side="top"
            align="end"
            sideOffset={4}
            collisionPadding={8}
            className="z-[100]"
          >
            <Popover.Popup className="epitaxy-root max-w-[min(260px,calc(100vw-16px))] rounded-lg border border-alpha-2 bg-bg-000 p-md shadow-md outline-hidden">
              <span className="block whitespace-pre-wrap break-words text-footnote text-secondary select-text">
                {error}
              </span>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </span>
  );
}
