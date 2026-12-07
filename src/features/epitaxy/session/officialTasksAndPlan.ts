/**
 * Official task/plan parsers (c11959232 Jp/XN).
 * Shared by Tasks pane, Plan pane, subagent, chat chrome.
 *
 * Primary (official densable Jp / dual-emit CLI contract — the only 1:1 path):
 *   system task_started / task_progress / task_notification (+ ISO timestamp)
 *   user / queue-operation `<task-notification>` XML (Qp)
 *
 * Legacy residual (older CLI / AppAgent jsonl with **no** system bookends):
 *   async_launched agentId may open a running row; TaskOutput tool_result may
 *   settle **that existing** row only. TaskOutput alone never invents a Tasks
 *   lifecycle — dual-emit is the product contract, residual is a safety net.
 */
import type { ChatMessage, SessionSummary } from "../../../adapters/desktopBridge/types";

export type OfficialTaskStatus = "completed" | "failed" | "running" | "stopped";

export type OfficialWorkflowAgentWireState = "done" | "error" | "pending" | "progress" | "running" | "start";
export type OfficialWorkflowAgentEffectiveState = "done" | "error" | "pending" | "running" | "stalled";
export type OfficialWorkflowPhaseStatus = "done" | "error" | "notRun" | "pending" | "running";

export type OfficialWorkflowPhaseItem = {
  type: "workflow_phase";
  index: number;
  title: string;
};

export type OfficialWorkflowAgentItem = {
  type: "workflow_agent";
  index: number;
  label: string;
  state: OfficialWorkflowAgentWireState;
  phaseIndex?: number;
  phaseTitle?: string;
  model?: string;
  tokens?: number;
  durationMs?: number;
  startedAt?: number;
  lastProgressAt?: number;
  error?: string;
};

export type OfficialWorkflowProgressItem = OfficialWorkflowPhaseItem | OfficialWorkflowAgentItem;

export type OfficialWorkflowCounts = {
  done: number;
  running: number;
  stalled: number;
  error: number;
  pending: number;
  total: number;
};

export type OfficialWorkflowPhaseGroup = {
  index: number;
  title: string;
  agents: OfficialWorkflowAgentItem[];
  counts: OfficialWorkflowCounts;
  status: OfficialWorkflowPhaseStatus;
};

export type OfficialWorkflowGroupedProgress = {
  counts: OfficialWorkflowCounts;
  phases: OfficialWorkflowPhaseGroup[];
  totalTokens: number;
};

export const OFFICIAL_WORKFLOW_UNPHASED_INDEX = Number.MAX_SAFE_INTEGER;
export const OFFICIAL_WORKFLOW_STALL_MS = 90_000;

export type OfficialBackgroundTask = {
  completedAt?: number;
  description: string;
  index: number;
  lastToolName?: string;
  /** Official Jp L: `/tasks/${taskId}.output` from CLI timeout/background tool_result. */
  outputFile?: string;
  prompt?: string;
  result?: string;
  startedAt?: number;
  status: OfficialTaskStatus;
  summary?: string;
  taskId: string;
  taskType?: string;
  toolUseId?: string;
  usage?: {
    durationMs: number;
    toolUses: number;
    totalTokens: number;
  };
  workflowProgress?: OfficialWorkflowProgressItem[];
};

const taskNotificationPattern = /<task-notification>([\s\S]*?)<\/task-notification>/g;
const taskIdPattern = /<task-id>([^<]+)<\/task-id>/;
/** TaskOutput tool_result residual (underscore tags, not task-notification). */
const taskOutputIdPattern = /<task_id>([^<]+)<\/task_id>/;
const taskOutputStatusPattern = /<status>([^<]+)<\/status>/;
const taskOutputTypePattern = /<task_type>([^<]+)<\/task_type>/;
const taskOutputBodyPattern = /<output>([\s\S]*?)<\/output>/;
const taskStatusPattern = /<status>([^<]+)<\/status>/;
const taskSummaryPattern = /<summary>([^<]+)<\/summary>/;
const taskResultPattern = /<result>([\s\S]*?)<\/result>/;
const taskToolUseIdPattern = /<tool-use-id>([^<]+)<\/tool-use-id>/;
const taskTypePattern = /<task-type>([^<]+)<\/task-type>/;
const taskOutputFilePattern = /<output-file>([^<]+)<\/output-file>/;
/** Official c62da `ze` — timeout / background bash writes an output file. */
const bashMovedToBackgroundPattern = new RegExp(
  "^[ \\t]*Command (?:(?:running in background|was manually backgrounded by user) with ID: ([^\\s.]+)|(?:did not complete within its \\d+s timeout and )?was moved to the background \\(ID: ([^\\s.)]+)\\)[^\\.\\n\\r\\u2028\\u2029]*)\\. Output is being written to: ([^\\n]+)",
  "gm",
);
const officialTaskOutputFileIdPattern = /^[a-z0-9][a-z0-9_-]*$/;
const taskDescriptionPattern =
  /^(Agent|Workflow|Dynamic workflow|Background workflow|Background command|Monitor|Remote task) "(.+?)" (?:completed|failed|was|stopped|stream|script|appears)/;
const taskTypeFromNotification: Record<string, string> = {
  Agent: "local_agent",
  Workflow: "local_workflow",
  "Dynamic workflow": "local_workflow",
  "Background workflow": "local_workflow",
  "Background command": "local_bash",
  Monitor: "local_bash",
  "Remote task": "remote_agent",
};

export function parseOfficialTasks(messages: ChatMessage[]): OfficialBackgroundTask[] {
  const tasks = new Map<string, OfficialBackgroundTask>();
  const ensureTask = (taskId: string) => {
    let task = tasks.get(taskId);
    if (!task) {
      task = {
        description: taskId,
        index: tasks.size,
        status: "running",
        taskId,
      };
      tasks.set(taskId, task);
    }
    return task;
  };

  for (const message of messages) {
    const raw = asRecord(message.raw);
    // Durable residual: user text OR queue-operation content with <task-notification>.
    if (raw.type === "user" || raw.type === "queue-operation") {
      for (const notification of parseTaskNotifications(raw, message)) {
        const task = ensureTask(notification.taskId);
        task.status = notification.status;
        if (notification.summary) task.summary = notification.summary;
        if (notification.result) task.result = notification.result;
        if (notification.toolUseId) task.toolUseId ??= notification.toolUseId;
        if (notification.taskType) task.taskType ??= notification.taskType;
        if (notification.description && task.description === task.taskId) task.description = notification.description;
        if (notification.outputFile && isOfficialTaskOutputFile(notification.outputFile, notification.taskId)) {
          task.outputFile = notification.outputFile;
        }
        if (task.completedAt === undefined && notification.status !== "running") task.completedAt = timestampFromRaw(raw);
      }
      if (raw.type === "user") {
        applyAgentAsyncLaunch(ensureTask, raw, message);
        applyTaskOutputCompletions(ensureTask, tasks, raw, message);
      }
      if (raw.type === "queue-operation") continue;
      continue;
    }

    if (!isOfficialTaskEvent(raw)) continue;
    const taskId = stringValue(raw.task_id) ?? stringValue(raw.taskId);
    if (!taskId) continue;
    const task = ensureTask(taskId);
    const timestamp = timestampFromRaw(raw);
    const toolUseId = stringValue(raw.tool_use_id) ?? stringValue(raw.toolUseId);
    if (toolUseId) task.toolUseId = toolUseId;

    switch (raw.subtype) {
      case "task_started":
        // Official Jp: set description/type/prompt/startedAt only — do NOT force
        // status=running (would re-open a task already closed by task_notification).
        task.description = stringValue(raw.description) ?? task.description;
        task.taskType = stringValue(raw.task_type) ?? stringValue(raw.taskType) ?? task.taskType;
        task.prompt = stringValue(raw.prompt) ?? task.prompt;
        if (task.startedAt === undefined) task.startedAt = timestamp;
        const startedOutput = stringValue(raw.output_file) ?? stringValue(raw.outputFile);
        if (startedOutput && isOfficialTaskOutputFile(startedOutput, taskId)) task.outputFile = startedOutput;
        break;
      case "task_progress": {
        if (task.startedAt === undefined) task.startedAt = timestamp;
        if (task.description === task.taskId) task.description = stringValue(raw.description) ?? task.description;
        task.usage = normalizeTaskUsage(raw.usage) ?? task.usage;
        task.lastToolName = stringValue(raw.last_tool_name) ?? stringValue(raw.lastToolName) ?? task.lastToolName;
        task.summary = stringValue(raw.summary) ?? task.summary;
        const nextProgress = normalizeOfficialWorkflowProgress(raw.workflow_progress ?? raw.workflowProgress);
        if (nextProgress) {
          task.workflowProgress = mergeOfficialWorkflowProgress(task.workflowProgress, nextProgress, timestamp ?? Date.now());
        }
        break;
      }
      case "task_notification": {
        task.status = normalizeTaskStatus(raw.status);
        if (task.completedAt === undefined) task.completedAt = timestamp;
        task.summary = stringValue(raw.summary) ?? task.summary;
        if (task.summary) {
          const descriptionMatch = task.summary.match(taskDescriptionPattern);
          if (descriptionMatch) {
            if (task.description === task.taskId) task.description = descriptionMatch[2];
            task.taskType ??= taskTypeFromNotification[descriptionMatch[1]];
          }
        }
        task.usage = normalizeTaskUsage(raw.usage) ?? task.usage;
        const notifiedOutput = stringValue(raw.output_file) ?? stringValue(raw.outputFile);
        if (notifiedOutput && isOfficialTaskOutputFile(notifiedOutput, taskId)) task.outputFile = notifiedOutput;
        break;
      }
    }
  }

  enrichOfficialBashTasks(tasks, messages);
  for (const task of tasks.values()) {
    if (task.taskType === undefined && task.workflowProgress?.length) {
      task.taskType = "local_workflow";
    }
    if (task.status !== "running" && task.workflowProgress?.length) {
      task.workflowProgress = settleOfficialWorkflowProgress(task.workflowProgress, task.status);
    }
  }
  return Array.from(tasks.values());
}

function parseTaskNotifications(raw: Record<string, unknown>, message: ChatMessage) {
  // queue-operation residual stores XML in `content`; user rows use message content / text.
  const text =
    (typeof raw.content === "string" ? raw.content : "")
    || rawUserText(raw)
    || message.text
    || "";
  if (!text.includes("<task-notification>")) return [];
  const notifications: Array<{
    description?: string;
    outputFile?: string;
    result?: string;
    status: OfficialTaskStatus;
    summary?: string;
    taskId: string;
    taskType?: string;
    toolUseId?: string;
  }> = [];
  for (const match of text.matchAll(taskNotificationPattern)) {
    const body = match[1];
    const taskId = body.match(taskIdPattern)?.[1];
    const rawStatus = body.match(taskStatusPattern)?.[1];
    if (!taskId || !rawStatus) continue;
    const summary = decodeTaskNotificationText(body.match(taskSummaryPattern)?.[1]);
    const descriptionMatch = summary?.match(taskDescriptionPattern);
    const xmlOutput = body.match(taskOutputFilePattern)?.[1];
    notifications.push({
      description: descriptionMatch?.[2],
      outputFile: xmlOutput && isOfficialTaskOutputFile(xmlOutput, taskId) ? xmlOutput : undefined,
      result: decodeTaskNotificationText(body.match(taskResultPattern)?.[1])?.trim(),
      status: normalizeTaskStatus(rawStatus),
      summary,
      taskId,
      taskType: body.match(taskTypePattern)?.[1] ?? (descriptionMatch ? taskTypeFromNotification[descriptionMatch[1]] : undefined),
      toolUseId: body.match(taskToolUseIdPattern)?.[1],
    });
  }
  return notifications;
}

/**
 * Official XN parse (c11959232):
 * writeEdits (Write/Edit/MultiEdit under first /.claude/plans/ path) preferred over ExitPlanMode plan.
 * return { content: write ?? exitPlan, path }
 */
export function parseOfficialPlan(messages: ChatMessage[]) {
  let writeContent: string | null = null;
  let exitPlan: string | null = null;
  let path: string | null = null;
  for (const message of messages) {
    const raw = asRecord(message.raw);
    if (raw.type !== "assistant") continue;
    if (("parent_tool_use_id" in raw && raw.parent_tool_use_id) || raw.parentToolUseId) continue;
    const items = rawMessageContent(raw);
    for (const item of items) {
      const record = asRecord(item);
      if (record.type !== "tool_use") continue;
      const name = stringValue(record.name);
      if (!name) continue;
      // Official XN: const e=a.input; if(!e) continue;
      if (record.input == null || typeof record.input !== "object") continue;
      const input = asRecord(record.input);
      if (name === "ExitPlanMode") {
        exitPlan = stringValue(input.plan) ?? exitPlan;
        continue;
      }
      const filePath = stringValue(input.file_path);
      if (filePath && filePath.includes("/.claude/plans/") && (path ??= filePath) === filePath) {
        if (name === "Write") {
          writeContent = stringValue(input.content) ?? writeContent;
        } else if (name === "Edit") {
          const oldString = stringValue(input.old_string);
          const newString = stringValue(input.new_string);
          if (writeContent !== null && oldString !== undefined && newString !== undefined) {
            writeContent = applyPlanEdit(writeContent, {
              old_string: oldString,
              new_string: newString,
              replace_all: input.replace_all === true,
            });
          }
        } else if (name === "MultiEdit" && Array.isArray(input.edits) && writeContent !== null) {
          for (const edit of input.edits) {
            const recordEdit = asRecord(edit);
            if (typeof recordEdit.old_string === "string" && typeof recordEdit.new_string === "string") {
              writeContent = applyPlanEdit(writeContent, recordEdit);
            }
          }
        }
      }
    }
  }
  return {
    content: writeContent ?? exitPlan ?? undefined,
    path: path ?? undefined,
  };
}

export function resolvePlanOpenPath(planPath: string, session: SessionSummary | null) {
  if (/^(\/|~\/|[A-Za-z]:[\\/])/.test(planPath)) return planPath;
  const cwd = session?.cwd;
  if (!cwd) return planPath;
  return `${cwd.replace(/[\\/]$/, "")}/${planPath.replace(/^\.?[\\/]/, "")}`;
}

export function applyPlanEdit(content: string, edit: Record<string, unknown>) {
  const oldString = stringValue(edit.old_string) ?? stringValue(edit.oldString);
  const newString = stringValue(edit.new_string) ?? stringValue(edit.newString);
  if (oldString === undefined || newString === undefined) return content;
  if (edit.replace_all === true || edit.replaceAll === true) return content.split(oldString).join(newString);
  const index = content.indexOf(oldString);
  if (index < 0) return content;
  return content.slice(0, index) + newString + content.slice(index + oldString.length);
}

/**
 * Legacy residual: toolUseResult.agentId + async_launched when stream lacks
 * system task_started. Official CLI always emits task_started with the same
 * agentId — then this only fills description/prompt/toolUseId.
 */
function applyAgentAsyncLaunch(
  ensureTask: (taskId: string) => OfficialBackgroundTask,
  raw: Record<string, unknown>,
  message: ChatMessage,
) {
  const top = asRecord(raw.toolUseResult ?? raw.tool_use_result);
  const agentId = stringValue(top.agentId) ?? stringValue(top.agent_id);
  const status = stringValue(top.status);
  if (!agentId || (status !== "async_launched" && status !== "running")) return;

  const task = ensureTask(agentId);
  if (task.status !== "running") return; // already terminal from later event
  task.taskType ??= "local_agent";
  const description = stringValue(top.description);
  if (description && (task.description === task.taskId || !task.description)) {
    task.description = description;
  }
  const prompt = stringValue(top.prompt);
  if (prompt) task.prompt ??= prompt;
  if (task.startedAt === undefined) task.startedAt = timestampFromRaw(raw);

  // Link Agent tool_use id when tool_result block is present.
  for (const item of rawMessageContent(raw)) {
    const record = asRecord(item);
    if (stringValue(record.type) !== "tool_result") continue;
    const toolUseId = stringValue(record.tool_use_id) ?? stringValue(record.toolUseId);
    if (toolUseId) task.toolUseId ??= toolUseId;
  }
}

/**
 * Legacy residual only: TaskOutput tool_result when CLI omitted task_notification.
 *   <task_id>…</task_id><task_type>local_agent</task_type><status>completed</status><output>…
 *
 * dual-emit is the official Jp contract — TaskOutput must NOT invent a Tasks row.
 * Only settles/enriches a task already known from:
 *   system task_* | user/queue-operation XML | async_launched residual.
 * If official bookend already closed the task, only attach result text.
 */
function applyTaskOutputCompletions(
  _ensureTask: (taskId: string) => OfficialBackgroundTask,
  tasks: Map<string, OfficialBackgroundTask>,
  raw: Record<string, unknown>,
  message: ChatMessage,
) {
  for (const item of rawMessageContent(raw)) {
    const record = asRecord(item);
    if (stringValue(record.type) !== "tool_result") continue;
    const blob =
      typeof record.content === "string"
        ? record.content
        : Array.isArray(record.content)
          ? record.content.map((part) => stringValue(asRecord(part).text) ?? "").join("\n")
          : "";
    if (!blob.includes("<task_id>") || !blob.includes("<status>")) continue;
    const taskId = blob.match(taskOutputIdPattern)?.[1];
    const rawStatus = blob.match(taskOutputStatusPattern)?.[1];
    if (!taskId || !rawStatus) continue;
    // Only terminal statuses settle the task; ignore non-terminal if any.
    if (rawStatus === "running" || rawStatus === "async_launched") continue;

    const existing = tasks.get(taskId);
    // No prior bookend/async/XML row → not official Jp; do not invent lifecycle.
    if (!existing) continue;

    const output = blob.match(taskOutputBodyPattern)?.[1]?.trim();
    // Official bookend already settled — enrich payload, do not re-open lifecycle.
    if (existing.status !== "running") {
      if (output) {
        existing.result ??= output;
        if (!existing.summary) {
          const firstLine = output.split("\n").map((line) => line.trim()).find(Boolean);
          if (firstLine) existing.summary = firstLine.slice(0, 200);
        }
      }
      continue;
    }

    // Legacy only: task was opened by async_launched residual (pre dual-emit CLI).
    existing.status = normalizeTaskStatus(rawStatus);
    existing.taskType ??= blob.match(taskOutputTypePattern)?.[1] ?? "local_agent";
    if (output) {
      existing.result ??= output;
      if (!existing.summary) {
        const firstLine = output.split("\n").map((line) => line.trim()).find(Boolean);
        if (firstLine) existing.summary = firstLine.slice(0, 200);
      }
    }
    if (existing.completedAt === undefined) {
      existing.completedAt = timestampFromRaw(raw);
    }
  }
}

export function isOfficialTaskEvent(raw: Record<string, unknown>) {
  return raw.type === "system" && (raw.subtype === "task_started" || raw.subtype === "task_progress" || raw.subtype === "task_notification");
}

/** Official cccc2cf0a `cC` — bash/monitor expand even without summary. */
const officialExpandableTaskTypes = new Set(["local_bash", "monitor_mcp"]);

/** Official RC `O=!T&&(E||D)`: expand when not subagent-open, and bash/monitor or summary≠description. */
export function officialTaskRowCanExpand(task: Pick<OfficialBackgroundTask, "description" | "result" | "summary" | "taskType">) {
  if (officialExpandableTaskTypes.has(task.taskType ?? "")) return true;
  if (task.result) return true;
  return Boolean(task.summary && task.summary !== task.description);
}

/** Official c62da `L` — output path must be `/tasks/${taskId}.output`. */
export function isOfficialTaskOutputFile(path: string, taskId: string) {
  if (!officialTaskOutputFileIdPattern.test(taskId)) return false;
  if (path.includes("\0")) return false;
  if (/^(?:[\\/]{2}|[\\/]\?\?[\\/])/.test(path)) return false;
  if (!(path.startsWith("/") || /^[A-Za-z]:[\\/]/.test(path))) return false;
  if (/(^|[\\/])\.\.([\\/]|$)/.test(path)) return false;
  return path.endsWith(`/tasks/${taskId}.output`) || path.endsWith(`\\tasks\\${taskId}.output`);
}

function toolResultText(record: Record<string, unknown>) {
  if (typeof record.content === "string") return record.content;
  if (Array.isArray(record.content)) {
    return record.content.map((part) => stringValue(asRecord(part).text) ?? "").join("\n");
  }
  return "";
}

function parseOfficialBashBackgroundOutput(text: string, taskId?: string) {
  bashMovedToBackgroundPattern.lastIndex = 0;
  const matches = Array.from(text.matchAll(bashMovedToBackgroundPattern));
  const match = taskId
    ? matches.findLast((item) => (item[1] ?? item[2]) === taskId)
    : matches.find((item) => text.slice(0, item.index).trim() === "");
  if (!match) return null;
  let path = match[3] ?? "";
  for (const suffix of [
    ". You will be notified",
    ". If it exits while",
    ". If it is still running",
    ". Its result is delivered",
    ". When it finishes",
    ". This session takes",
    ". If you still need",
  ]) {
    const index = path.indexOf(suffix);
    if (index !== -1) path = path.slice(0, index);
  }
  path = path.trimEnd();
  if (path.endsWith(".")) path = path.slice(0, -1);
  const id = match[1] ?? match[2];
  if (!id) return null;
  return { path, taskId: id };
}

/**
 * Official Xe/Ke: bash tool_use command → prompt; timeout tool_result → outputFile.
 * Does not invent Tasks rows — only enriches task_started local_bash.
 */
function enrichOfficialBashTasks(tasks: Map<string, OfficialBackgroundTask>, messages: ChatMessage[]) {
  const bashByToolUseId = new Map<string, OfficialBackgroundTask>();
  for (const task of tasks.values()) {
    if (task.taskType === "local_bash" && task.toolUseId) bashByToolUseId.set(task.toolUseId, task);
  }
  if (bashByToolUseId.size === 0 && ![...tasks.values()].some((task) => task.taskType === "local_bash")) return;

  for (const message of messages) {
    const raw = asRecord(message.raw);
    if (raw.type !== "assistant" && raw.type !== "user") continue;
    for (const item of rawMessageContent(raw)) {
      const record = asRecord(item);
      if (stringValue(record.type) === "tool_use" && stringValue(record.name) === "Bash") {
        const id = stringValue(record.id);
        const task = id ? bashByToolUseId.get(id) : undefined;
        if (!task) continue;
        const input = asRecord(record.input);
        const command = stringValue(input.command);
        if (command) task.prompt ??= command;
        continue;
      }
      if (stringValue(record.type) !== "tool_result") continue;
      const toolUseId = stringValue(record.tool_use_id) ?? stringValue(record.toolUseId);
      const linked = toolUseId ? bashByToolUseId.get(toolUseId) : undefined;
      const blob = toolResultText(record);
      if (!blob.includes("Output is being written to:")) continue;
      const parsed = parseOfficialBashBackgroundOutput(blob, linked?.taskId);
      if (!parsed) continue;
      const task = linked ?? tasks.get(parsed.taskId);
      if (!task || task.taskType !== "local_bash") continue;
      if (isOfficialTaskOutputFile(parsed.path, parsed.taskId) || isOfficialTaskOutputFile(parsed.path, task.taskId)) {
        task.outputFile ??= parsed.path;
      }
    }
  }
}

export function officialTaskKind(taskType?: string) {
  switch (taskType) {
    case "local_agent":
    case "in_process_teammate":
      return { kind: "agent", label: "Agent" };
    case "remote_agent":
      return { kind: "remote_agent", label: "Remote agent" };
    case "local_bash":
      return { kind: "bash", label: "Bash" };
    case "local_workflow":
      return { kind: "workflow", label: "Workflow" };
    case "monitor_mcp":
      return { kind: "monitor", label: "Monitor" };
    case "dream":
      return { kind: "dream", label: "Dream" };
    default:
      return { kind: "task", label: taskType ?? "Task" };
  }
}

function rawMessageContent(raw: Record<string, unknown>) {
  const message = asRecord(raw.message);
  const content = raw.content ?? message.content;
  return Array.isArray(content) ? content : [];
}

function rawUserText(raw: Record<string, unknown>) {
  const message = asRecord(raw.message);
  const content = raw.content ?? message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((item) => stringValue(asRecord(item).text) ?? "").join("\n");
  }
  return "";
}

function normalizeTaskStatus(value: unknown): OfficialTaskStatus {
  if (value === "running") return "running";
  if (value === "failed") return "failed";
  if (value === "stopped" || value === "killed") return "stopped";
  return "completed";
}

function normalizeTaskUsage(value: unknown): OfficialBackgroundTask["usage"] | undefined {
  const raw = asRecord(value);
  const totalTokens = numberValue(raw.total_tokens ?? raw.totalTokens);
  const toolUses = numberValue(raw.tool_uses ?? raw.toolUses);
  const durationMs = numberValue(raw.duration_ms ?? raw.durationMs);
  if (!totalTokens && !toolUses && !durationMs) return undefined;
  return { durationMs, toolUses, totalTokens };
}

function isWorkflowAgentWireState(value: unknown): value is OfficialWorkflowAgentWireState {
  return (
    value === "done"
    || value === "error"
    || value === "pending"
    || value === "progress"
    || value === "running"
    || value === "start"
  );
}

export function normalizeOfficialWorkflowProgress(value: unknown): OfficialWorkflowProgressItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: OfficialWorkflowProgressItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (raw.type === "workflow_phase") {
      const resolvedIndex = optionalNumber(raw.index) ?? items.length;
      items.push({
        type: "workflow_phase",
        index: resolvedIndex,
        title: stringValue(raw.title) ?? stringValue(raw.label) ?? `Phase ${resolvedIndex + 1}`,
      });
      continue;
    }
    if (raw.type !== "workflow_agent" && raw.type !== "agent") continue;
    const resolvedIndex = optionalNumber(raw.index) ?? items.length;
    const agent: OfficialWorkflowAgentItem = {
      type: "workflow_agent",
      index: resolvedIndex,
      label: stringValue(raw.label) ?? stringValue(raw.title) ?? "",
      state: isWorkflowAgentWireState(raw.state) ? raw.state : "pending",
    };
    const phaseIndex = optionalNumber(raw.phaseIndex ?? raw.phase_index);
    if (phaseIndex !== undefined) agent.phaseIndex = phaseIndex;
    const phaseTitle = stringValue(raw.phaseTitle ?? raw.phase_title);
    if (phaseTitle !== undefined) agent.phaseTitle = phaseTitle;
    const model = stringValue(raw.model);
    if (model !== undefined) agent.model = model;
    const tokens = optionalNumber(raw.tokens);
    if (tokens !== undefined) agent.tokens = Math.max(0, tokens);
    const durationMs = optionalNumber(raw.durationMs ?? raw.duration_ms);
    if (durationMs !== undefined) agent.durationMs = Math.max(0, durationMs);
    const startedAt = optionalNumber(raw.startedAt ?? raw.started_at);
    if (startedAt !== undefined) agent.startedAt = startedAt;
    const lastProgressAt = optionalNumber(raw.lastProgressAt ?? raw.last_progress_at);
    if (lastProgressAt !== undefined) agent.lastProgressAt = lastProgressAt;
    const error = stringValue(raw.error);
    if (error !== undefined) agent.error = error;
    items.push(agent);
  }
  return items.length > 0 ? items : undefined;
}

/** Official c62da1b56 `Q`/`gt` — settle in-flight workflow agents once the workflow stops running. */
export function settleOfficialWorkflowProgress(
  progress: OfficialWorkflowProgressItem[],
  status: OfficialTaskStatus,
): OfficialWorkflowProgressItem[] {
  if (status === "running") return progress;
  let changed = false;
  const fallbackError =
    status === "stopped" ? "Stopped before completion" : "Workflow ended before completion";
  const settled = progress.map((item): OfficialWorkflowProgressItem => {
    if (item.type !== "workflow_agent") return item;
    const inFlight =
      item.state === "progress"
      || item.state === "running"
      || (item.state === "start" && (item.startedAt !== undefined || (item.tokens ?? 0) > 0));
    if (!inFlight) return item;
    changed = true;
    return {
      ...item,
      state: "error",
      error: item.error ?? fallbackError,
    };
  });
  return changed ? settled : progress;
}

/** Official c62da1b56 `Ze` — incremental merge preserving `startedAt` and deduping by `${type}:${index}`. */
export function mergeOfficialWorkflowProgress(
  prev: OfficialWorkflowProgressItem[] | undefined,
  next: OfficialWorkflowProgressItem[],
  nowMs: number = Date.now(),
): OfficialWorkflowProgressItem[] {
  const stamp = (
    item: OfficialWorkflowProgressItem,
    previous?: OfficialWorkflowProgressItem,
  ): OfficialWorkflowProgressItem => {
    if (
      item.type !== "workflow_agent"
      || item.startedAt !== undefined
      || item.state === "start"
      || item.state === "pending"
    ) {
      return item;
    }
    const prevStartedAt = previous?.type === "workflow_agent" ? previous.startedAt : undefined;
    return { ...item, startedAt: prevStartedAt ?? nowMs };
  };

  const merged = new Map<string, OfficialWorkflowProgressItem>();
  if (prev?.length) {
    for (const item of prev) {
      merged.set(`${item.type}:${item.index}`, item);
    }
  }
  for (const item of next) {
    const key = `${item.type}:${item.index}`;
    merged.set(key, stamp(item, merged.get(key)));
  }
  return Array.from(merged.values());
}

/** Official c62da1b56 `fe` — effective agent state with optional stall detection. */
export function effectiveWorkflowAgentState(
  agent: OfficialWorkflowAgentItem,
  options?: { now?: number; stallMs?: number },
): OfficialWorkflowAgentEffectiveState {
  if (agent.state === "done") return "done";
  if (agent.state === "error") return "error";
  const isActive =
    agent.state === "progress"
    || agent.state === "running"
    || (agent.state === "start" && agent.startedAt !== undefined);
  if (isActive) {
    const now = options?.now;
    const stallMs = options?.stallMs ?? OFFICIAL_WORKFLOW_STALL_MS;
    return now !== undefined && agent.lastProgressAt !== undefined && now - agent.lastProgressAt > stallMs
      ? "stalled"
      : "running";
  }
  return "pending";
}

function emptyWorkflowCounts(): OfficialWorkflowCounts {
  return { done: 0, running: 0, stalled: 0, error: 0, pending: 0, total: 0 };
}

function accumulateWorkflowCount(
  counts: OfficialWorkflowCounts,
  agent: OfficialWorkflowAgentItem,
  now?: number,
  stallMs?: number,
) {
  counts.total += 1;
  const eff = effectiveWorkflowAgentState(agent, { now, stallMs });
  if (eff === "stalled") {
    counts.running += 1;
    counts.stalled += 1;
  } else {
    counts[eff] += 1;
  }
}

function computeWorkflowPhaseStatus(counts: OfficialWorkflowCounts, settled: boolean): OfficialWorkflowPhaseStatus {
  if (counts.error > 0) return "error";
  if (counts.running > 0) return settled ? "done" : "running";
  if (counts.total === 0 || counts.pending === counts.total) return settled ? "notRun" : "pending";
  if (counts.done === counts.total || settled) return "done";
  return "running";
}

/** Official c62da1b56 `ge` — group flat workflow progress items into sorted phases with counts & status. */
export function groupOfficialWorkflowProgress(
  progress: OfficialWorkflowProgressItem[] | undefined,
  options?: { now?: number; stallMs?: number; settled?: boolean },
): OfficialWorkflowGroupedProgress | undefined {
  if (!progress?.length) return undefined;
  const now = options?.now;
  const stallMs = options?.stallMs ?? OFFICIAL_WORKFLOW_STALL_MS;
  const settled = options?.settled ?? false;
  const phases: OfficialWorkflowPhaseGroup[] = [];
  const byIndex = new Map<number, OfficialWorkflowPhaseGroup>();
  const titleSourceByIndex = new Map<number, "explicit" | "agent" | "placeholder">();

  const ensurePhase = (
    index: number,
    title?: string,
    explicit = false,
  ): OfficialWorkflowPhaseGroup => {
    let group = byIndex.get(index);
    if (!group) {
      group = {
        index,
        title: title ?? `Phase ${index + 1}`,
        agents: [],
        counts: emptyWorkflowCounts(),
        status: "pending",
      };
      byIndex.set(index, group);
      titleSourceByIndex.set(index, explicit && title ? "explicit" : title ? "agent" : "placeholder");
      phases.push(group);
    } else if (title) {
      const currentSource = titleSourceByIndex.get(index) ?? "placeholder";
      if (explicit) {
        group.title = title;
        titleSourceByIndex.set(index, "explicit");
      } else if (currentSource === "placeholder") {
        group.title = title;
        titleSourceByIndex.set(index, "agent");
      }
    }
    return group;
  };

  const totalCounts = emptyWorkflowCounts();
  let totalTokens = 0;

  for (const item of progress) {
    if (item.type === "workflow_phase") {
      ensurePhase(item.index, item.title, true);
      continue;
    }
    const group =
      item.phaseIndex === undefined
        ? ensurePhase(OFFICIAL_WORKFLOW_UNPHASED_INDEX, undefined)
        : ensurePhase(item.phaseIndex, item.phaseTitle);
    group.agents.push(item);
    accumulateWorkflowCount(group.counts, item, now, stallMs);
    accumulateWorkflowCount(totalCounts, item, now, stallMs);
    if (item.tokens) {
      totalTokens += item.tokens;
    }
  }

  const unphased = byIndex.get(OFFICIAL_WORKFLOW_UNPHASED_INDEX);
  if (unphased) {
    unphased.title = phases.length > 1 ? "Other agents" : "Agents";
  }

  for (const phase of phases) {
    phase.status = computeWorkflowPhaseStatus(phase.counts, settled);
  }

  phases.sort((a, b) => a.index - b.index);
  return { counts: totalCounts, phases, totalTokens };
}

const workflowSummaryPrefixPattern =
  /^(?:(?:Dynamic|Background) w|W)orkflow ".+?" (?:completed|failed|stopped|was killed)(?::\s*(.+))?\.?\s*$/s;

function capitalizeFirst(value: string): string {
  return value.length > 0 ? value[0].toUpperCase() + value.slice(1) : value;
}

/** Official c62da1b56 `ye` — strip workflow boilerplate prefix from summary. */
export function cleanWorkflowSummary(summary?: string, description?: string): string | undefined {
  if (!summary || summary === description) return undefined;
  const match = summary.match(workflowSummaryPrefixPattern);
  if (match) {
    const rest = match[1]?.trim();
    return rest ? capitalizeFirst(rest) : undefined;
  }
  return capitalizeFirst(summary);
}

export function formatCompactWorkflowTokens(tokens: number): string {
  const value = Number.isFinite(tokens) ? Math.max(0, Math.round(tokens)) : 0;
  if (value < 1000) return String(value);
  const thousands = Math.round(value / 100) / 10;
  if (thousands < 1000) return `${thousands.toFixed(1).replace(/\.0$/, "")}k`;
  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

const workflowModelCtxPattern = /-1m\b|\[1m\]/i;
const workflowModelModernPattern =
  /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?![\d.])(-fast)?(?:-(\d{8}|latest))?/i;
const workflowModelLegacyPattern =
  /^claude-(\d{1,2})(?:-(\d{1,2}))?-(opus|sonnet|haiku)(?:-(\d{8}|latest))?$/i;

/** Official shared-0 `km`/`nh` — compact human-readable Claude model label. */
export function formatOfficialWorkflowModel(model?: string): string | null {
  if (!model) return null;
  const trimmed = model.trim();
  if (!trimmed) return null;
  const ctx = workflowModelCtxPattern.test(trimmed) ? "1M" : undefined;
  const cleaned = trimmed.replace(workflowModelCtxPattern, "");

  const modern = cleaned.match(workflowModelModernPattern);
  if (modern) {
    const [, family, major, minor, fast] = modern;
    const base = `${family.charAt(0).toUpperCase() + family.slice(1).toLowerCase()} ${minor && minor !== "0" ? `${major}.${minor}` : major}`;
    const suffix = fast ? "Fast" : undefined;
    return [base, suffix, ctx].filter(Boolean).join(" ");
  }

  const legacy = cleaned.match(workflowModelLegacyPattern);
  if (legacy) {
    const [, major, minor, family] = legacy;
    const base = `${minor && minor !== "0" ? `${major}.${minor}` : major} ${family.charAt(0).toUpperCase() + family.slice(1).toLowerCase()}`;
    return [base, ctx].filter(Boolean).join(" ");
  }

  return trimmed;
}

/** Official cd5a31703 `g1` — compact duration supporting hours, minutes, and seconds. */
export function formatOfficialWorkflowDuration(durationMs: number): string {
  const totalSeconds = Number.isFinite(durationMs) ? Math.max(0, Math.round(durationMs / 1000)) : 0;
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function timestampFromRaw(raw: Record<string, unknown>) {
  // Official Jp `Xp(e)`: `const t=e.timestamp;if(!t)return`. Host stamps
  // missing SDK timestamps onto the event; do not invent from hydrate createdAt.
  const value = stringValue(raw.timestamp);
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isNaN(parsed) ? undefined : parsed;
}

function decodeTaskNotificationText(value?: string) {
  return value?.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
}

/** Official zR `RR`: round seconds; always show `Nm Ns` when ≥60s (incl. 0s remainder). */
export function formatDuration(durationMs: number) {
  const totalSeconds = Math.round(durationMs / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  return `${Math.floor(totalSeconds / 60)}m ${totalSeconds % 60}s`;
}

export function formatTokens(tokens: number) {
  return `${tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : String(tokens)} tokens`;
}

/**
 * Official zR usage line: duration from usage.duration_ms, else bookend
 * startedAt/completedAt (or running elapsed). Tokens/toolUses only when usage present.
 */
export function resolveOfficialTaskUsageParts(
  task: Pick<OfficialBackgroundTask, "completedAt" | "startedAt" | "status" | "usage">,
  nowMs: number = Date.now(),
): string[] {
  const durationMs =
    task.usage?.durationMs
    ?? (task.startedAt != null && task.completedAt != null
      ? Math.max(0, task.completedAt - task.startedAt)
      : task.status === "running" && task.startedAt != null
        ? Math.max(0, nowMs - task.startedAt)
        : undefined);
  const parts: string[] = [];
  if (durationMs != null && (durationMs > 0 || Boolean(task.usage))) {
    parts.push(formatDuration(durationMs));
  }
  if (task.usage) {
    parts.push(
      formatTokens(task.usage.totalTokens),
      `${task.usage.toolUses} ${task.usage.toolUses === 1 ? "tool use" : "tool uses"}`,
    );
  }
  return parts;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}
