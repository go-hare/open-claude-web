/**
 * Official cd5a31703-B4nKQMBN.js `E1` / `w1` compact `C0e` — Fu `workflow` card (pin 2.31226.1).
 *
 * Compact (T1 && !inGroup && preLaunch|running): `y1` `group/tool my-[6px]` + Ay 318px row,
 * hy surface, title via bs, footnote Starting/Workflow, Fy CaretRight when clickable.
 * Settled: Zg-like Running/Ran workflow + title + Stopped/Failed.
 *
 * Click → optional `onOpenTasks` (coordinator `actions.openTasks`). No task-id deep-link.
 */

import {
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { Icon } from "../../../shell/icons";
import {
  effectiveWorkflowAgentState,
  formatOfficialWorkflowDuration,
  groupOfficialWorkflowProgress,
  type OfficialBackgroundTask,
  type OfficialWorkflowCounts,
} from "./officialTasksAndPlan";
import {
  extractOfficialWorkflowSurface,
  officialWorkflowCompactFootnote,
  officialWorkflowSettledVerb,
  officialWorkflowViewLabel,
  type OfficialWorkflowSurfaceTool,
} from "./officialWorkflowSurface";
import { WorkflowAgentCount, WorkflowAgentMatrix } from "./OfficialWorkflowTaskCard";

const EMPTY_WORKFLOW_COUNTS: OfficialWorkflowCounts = {
  done: 0,
  running: 0,
  stalled: 0,
  error: 0,
  pending: 0,
  total: 0,
};

/** cd5a `y1` = `group/tool my-[6px] ${Ay}`; Ay = c425 `R`/`p` (`pl-lg py-2.5`). */
const C0E_Y1 =
  "group/tool my-[6px] relative isolate flex self-start min-w-[318px] max-w-[318px] items-start gap-xs rounded-lg pl-lg py-2.5 text-left text-pretty";
const C0E_CLICKABLE = "group/btn focus-visible:outline-hidden hide-focus-ring focus-visible:shadow-focus";
const C0E_SURFACE =
  "epitaxy-task-card-surface epitaxy-card-outline-inset absolute inset-0 -z-[1] rounded-[inherit] group-hover/btn:bg-fill-ghost-hover";
const E1_ROW =
  "relative flex self-start max-w-full items-center py-0 gap-0.75 text-left rounded-sm [--cds-assistant-message-text-inset:0px] [--cds-assistant-message-text-stop:0px]";

export function OfficialWorkflowSurfaceCard({
  inGroup = false,
  onOpenTasks,
  task,
  tool,
}: {
  inGroup?: boolean;
  onOpenTasks?: () => void;
  task?: OfficialBackgroundTask;
  tool: OfficialWorkflowSurfaceTool;
}): ReactNode | null {
  const model = extractOfficialWorkflowSurface(tool, inGroup);
  if (!model) return null;

  const hasTask = task !== undefined;
  const isPreLaunch = hasTask ? false : model.isPreLaunch;
  const status = model.failed ? "failed" : hasTask ? task.status : model.status;
  const running = status === "running";
  const failed = status === "failed";
  const stopped = status === "stopped";
  const compact = hasTask ? !inGroup && running : model.compact;
  const title = model.title || (task?.description ?? "");

  if (compact) {
    return (
      <OfficialWorkflowC0e
        isPreLaunch={isPreLaunch}
        onOpen={onOpenTasks}
        task={task}
        title={title}
      />
    );
  }

  const verb = officialWorkflowSettledVerb(running);
  const shine = running && !failed;
  const badge = stopped ? (
    <span className="shrink-0 text-body text-secondary" data-intl-id="1LBny5MvRa">
      Stopped
    </span>
  ) : failed ? (
    <span className="shrink-0 text-body text-danger" data-intl-id="vXCeIi67rj">
      Failed
    </span>
  ) : null;

  return (
    <div className={E1_ROW} data-official-source="cd5a31703-B4nKQMBN.js:E1">
      <span
        className={`shrink-0 text-body ${failed ? "text-danger" : running ? "text-primary" : "text-secondary"}${shine ? " epitaxy-text-shine" : ""}`}
        data-intl-id={running ? "5ERbNHcYuQ" : "cvADfWAsqS"}
      >
        {verb.text}
      </span>
      {title !== "" ? (
        <span className="text-body text-secondary truncate min-w-0">{title}</span>
      ) : null}
      {badge}
    </div>
  );
}

function OfficialWorkflowC0e({
  isPreLaunch,
  onOpen,
  task,
  title,
}: {
  isPreLaunch: boolean;
  onOpen?: () => void;
  task?: OfficialBackgroundTask;
  title: string;
}): ReactNode {
  const isLiveRunning = Boolean(task && task.status === "running");
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isLiveRunning) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isLiveRunning]);

  const grouped = useMemo(
    () =>
      groupOfficialWorkflowProgress(task?.workflowProgress, {
        now: nowMs,
        settled: false,
      }),
    [task?.workflowProgress, nowMs],
  );

  const agentsWithState = useMemo(() => {
    if (!grouped) return [];
    return grouped.phases.flatMap((phase) =>
      phase.agents.map((agent) => ({
        label: agent.label,
        state: effectiveWorkflowAgentState(agent, { now: nowMs }),
      })),
    );
  }, [grouped, nowMs]);

  const hasTitle = title !== "";
  const footnote = officialWorkflowCompactFootnote(isPreLaunch);
  const clickable = onOpen !== undefined;
  const view = officialWorkflowViewLabel(title);
  const onKeyDown = clickable
    ? (event: ReactKeyboardEvent<HTMLElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }
    : undefined;

  const content = (
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      {hasTitle ? (
        <span className="min-w-0 truncate text-body text-primary">{title}</span>
      ) : null}
      <span
        className={`flex min-w-0 items-center gap-md text-footnote text-muted tabular-nums ${hasTitle ? "" : "pb-0.75"}`}
        style={{ minHeight: "var(--cds-leading-body)" }}
      >
        <span
          className={`shrink-0 text-secondary${!hasTitle ? " epitaxy-text-shine" : ""}`}
          data-intl-id={isPreLaunch ? "h80VjAcT3+" : "pv1lF7n7cd"}
        >
          {footnote.text}
        </span>
        {grouped && grouped.counts.total > 0 ? (
          <span className="shrink-0">
            <WorkflowAgentCount counts={grouped.counts} muted={false} />
          </span>
        ) : null}
        {task?.startedAt !== undefined ? (
          <span className="shrink-0 tabular-nums">
            {formatOfficialWorkflowDuration(Math.max(0, nowMs - task.startedAt))}
          </span>
        ) : null}
      </span>
      <span className="block pt-sm pb-0.5">
        <WorkflowAgentMatrix
          agents={agentsWithState}
          anticipate
          counts={grouped?.counts ?? EMPTY_WORKFLOW_COUNTS}
          maxRows={8}
          wrap
        />
      </span>
    </span>
  );

  const surface = (
    <div aria-hidden className={C0E_SURFACE} data-official-hy="c425fb3cf-C8q5-d1_.js:hy" />
  );

  if (clickable) {
    return (
      <button
        aria-label={view.text}
        className={`${C0E_Y1} ${C0E_CLICKABLE} pr-[8px]`}
        data-intl-id={hasTitle ? "bbTYecAUn+" : "8vTH0UDtIN"}
        data-official-source="cd5a31703-B4nKQMBN.js:C0e"
        onClick={onOpen}
        onKeyDown={onKeyDown}
        type="button"
      >
        {surface}
        {content}
        <span className="flex shrink-0 items-center self-start text-muted">
          <Icon name="CaretRight" size="sm" />
        </span>
      </button>
    );
  }

  return (
    <div className={`${C0E_Y1} pr-[16px]`} data-official-source="cd5a31703-B4nKQMBN.js:C0e">
      {surface}
      {content}
    </div>
  );
}
