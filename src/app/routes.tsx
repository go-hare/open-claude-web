import { useEffect, type ComponentType } from "react";
import { lazyNamed } from "./lazyRoute";
import { publicRoutes } from "./publicRoutes";

type LazyRouteComponent = ComponentType<RouteViewProps>;

const loadWorkspacePages = () => import("../features/workspace/WorkspacePages");

const AnalyticsPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/analytics/AnalyticsPage"),
  "AnalyticsPage",
);
const CoworkScheduledTaskDetail = lazyNamed<LazyRouteComponent>(
  () => import("../features/cowork/scheduled/ScheduledTaskDetail"),
  "ScheduledTaskDetail",
);
const CoworkScheduledTaskEditor = lazyNamed<LazyRouteComponent>(
  () => import("../features/cowork/scheduled/ScheduledTaskEditor"),
  "ScheduledTaskEditor",
);
const CoworkScheduledTasks = lazyNamed<LazyRouteComponent>(
  () => import("../features/cowork/scheduled/ScheduledTasks"),
  "ScheduledTasks",
);
const CoworkHome = lazyNamed<LazyRouteComponent>(
  () => import("../features/cowork/CoworkHome"),
  "CoworkHome",
);
const CoworkSessionPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/cowork/session/CoworkSessionPage"),
  "CoworkSessionPage",
);
const WebCodePage = lazyNamed<LazyRouteComponent>(
  () => import("../features/webcode/WebCodePage"),
  "WebCodePage",
);
const CustomizePage = lazyNamed<LazyRouteComponent>(
  () => import("../features/customize/CustomizePage"),
  "CustomizePage",
);
const DispatchPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/dispatch/DispatchPage"),
  "DispatchPage",
);
const EpitaxyHome = lazyNamed<LazyRouteComponent>(
  () => import("../features/epitaxy/EpitaxyHome"),
  "EpitaxyHome",
);
const EpitaxyNotFoundPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/epitaxy/EpitaxyNotFoundPage"),
  "EpitaxyNotFoundPage",
);
const EpitaxyPlainNotFoundPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/epitaxy/EpitaxyPlainNotFoundPage"),
  "EpitaxyPlainNotFoundPage",
);
const EpitaxySessionPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/epitaxy/EpitaxySessionPage"),
  "EpitaxySessionPage",
);
const ScheduledTaskDetail = lazyNamed<LazyRouteComponent>(
  () => import("../features/scheduled/ScheduledTaskDetail"),
  "ScheduledTaskDetail",
);
const ScheduledTaskEditor = lazyNamed<LazyRouteComponent>(
  () => import("../features/scheduled/ScheduledTaskEditor"),
  "ScheduledTaskEditor",
);
const ScheduledTasks = lazyNamed<LazyRouteComponent>(
  () => import("../features/scheduled/ScheduledTasks"),
  "ScheduledTasks",
);
const SettingsPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/settings/SettingsPage"),
  "SettingsPage",
);
const PageNotFound = lazyNamed<LazyRouteComponent>(
  () => import("../features/shared/PageNotFound"),
  "PageNotFound",
);
const TasksPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/tasks/TasksPage"),
  "TasksPage",
);
const ArtifactsLibraryPage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "ArtifactsLibraryPage");
const BlankProjectPage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "BlankProjectPage");
const DFramePageNotFoundPage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "DFramePageNotFoundPage");
const ProjectCreatePage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "ProjectCreatePage");
const ProjectsNoPermissionPage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "ProjectsNoPermissionPage");
const ProjectsPage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "ProjectsPage");
const RecentsPage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "RecentsPage");
const SpaceIndexPage = lazyNamed<LazyRouteComponent>(loadWorkspacePages, "SpaceIndexPage");
const SpaceDetailPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/workspace/SpaceDetailPage"),
  "SpaceDetailPage",
);

export type RouteKind = "epitaxy" | "code" | "customize" | "settings";

export type RouteViewProps = {
  route: AppRoute;
  onNavigate: (path: string) => void;
};

export type AppRoute = {
  id: string;
  path: string;
  title: string;
  navKey: string;
  kind: RouteKind;
  frame?: "dframe" | "standalone";
  sourceChunk: string;
  Component: ComponentType<RouteViewProps>;
  match?: (pathname: string) => boolean;
};

const startsWithPath = (pathname: string, prefix: string) => {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
};

const codeReservedSessionSegments = new Set([
  "agents",
  "apps",
  "dev",
  "dispatch",
  "disabled",
  "pull-requests",
  "remote-agents",
  "scheduled",
  "tasks",
]);

const isReservedCodeSessionPath = (pathname: string) => {
  const match = /^\/code\/([^/?#]+)/.exec(pathname);
  const segment = match?.[1] ?? "";
  return codeReservedSessionSegments.has(segment);
};

function CoworkLegacyTaskRedirect() {
  useEffect(() => {
    window.history.replaceState({}, "", "/task/new");
    window.dispatchEvent(new Event("app:navigation"));
  }, []);
  return null;
}

/**
 * Official Pos residual (index-D35w9RK9.js):
 *   isLoggedOut → /login
 *   else → uAe(account) which returns "/task/new" (Cowork home), not Code `/code`.
 * Product must not map bare `/` to EpitaxyHome/Code.
 */
function RootHomeRedirect() {
  useEffect(() => {
    window.history.replaceState({}, "", "/task/new");
    window.dispatchEvent(new Event("app:navigation"));
  }, []);
  return null;
}

export const routes: AppRoute[] = [
  {
    id: "root-home",
    path: "/",
    title: "Home",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "index-D35w9RK9.js Pos → uAe → /task/new",
    Component: RootHomeRedirect,
    match: (pathname) => pathname === "/",
  },
  {
    id: "cowork-home",
    path: "/task/new",
    title: "新任务",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "c62135ccf-Dn28vJ3V.js ur AgentNewPageContent",
    Component: CoworkHome,
    match: (pathname) => pathname === "/task/new",
  },
  {
    id: "legacy-new-chat",
    path: "/new",
    title: "New chat",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "c62135ccf-Dn28vJ3V.js Nds t(\"new\") beforeLoad -> /task/new",
    Component: CoworkLegacyTaskRedirect,
  },
  {
    id: "legacy-chat",
    path: "/chat/:uuid",
    title: "Chat",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "c62135ccf-Dn28vJ3V.js Nds t(\"chat/$uuid\") beforeLoad -> /task/new",
    Component: CoworkLegacyTaskRedirect,
    match: (pathname) => pathname.startsWith("/chat/"),
  },
  {
    id: "legacy-cowork-agent",
    path: "/cowork/agent",
    title: "Cowork",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "c62135ccf-Dn28vJ3V.js Nds t(\"cowork/agent\") beforeLoad -> /task/new",
    Component: CoworkLegacyTaskRedirect,
    match: (pathname) => pathname === "/cowork/agent",
  },
  {
    id: "code-home",
    path: "/code",
    title: "新会话",
    navKey: "new-session",
    kind: "code",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: EpitaxyHome,
    match: (pathname) => pathname === "/code",
  },

  {
    id: "code-session",
    path: "/code/:sessionId",
    title: "本地会话",
    navKey: "new-session",
    kind: "code",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: EpitaxySessionPage,
    match: (pathname) => pathname.startsWith("/code/") && !isReservedCodeSessionPath(pathname),
  },
  {
    id: "cowork-session",
    path: "/local_sessions/:sessionId",
    title: "本地任务",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "c21f11e6d-CxD82rYo.js xos/bos local_sessions/$sessionId",
    Component: CoworkSessionPage,
    match: (pathname) => pathname.startsWith("/local_sessions/"),
  },
  {
    id: "scheduled-task-new",
    path: "/scheduled-task/new",
    title: "新建定时任务",
    navKey: "scheduled",
    kind: "epitaxy",
    sourceChunk: "c21f11e6d-CxD82rYo.js Nds scheduled-task canonical + local editor",
    Component: CoworkScheduledTaskEditor,
  },
  {
    id: "scheduled-task-detail",
    path: "/scheduled-task/:taskId",
    title: "定时任务详情",
    navKey: "scheduled",
    kind: "epitaxy",
    sourceChunk: "c21f11e6d-CxD82rYo.js Nds scheduled-task/$id canonical",
    Component: CoworkScheduledTaskDetail,
    match: (pathname) => startsWithPath(pathname, "/scheduled-task") && pathname !== "/scheduled-task" && pathname !== "/scheduled-task/new",
  },
  {
    id: "scheduled-task",
    path: "/scheduled-task",
    title: "定时任务",
    navKey: "scheduled",
    kind: "epitaxy",
    sourceChunk: "c21f11e6d-CxD82rYo.js Nds scheduled-task canonical",
    Component: CoworkScheduledTasks,
  },
  {
    id: "code-apps",
    path: "/code/apps",
    title: "应用",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: EpitaxyNotFoundPage,
    match: (pathname) => startsWithPath(pathname, "/code/apps"),
  },
  {
    id: "code-dev",
    path: "/code/dev",
    title: "调试",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: EpitaxyNotFoundPage,
    match: (pathname) => startsWithPath(pathname, "/code/dev"),
  },
  {
    id: "code-agents",
    path: "/code/agents",
    title: "Agents",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "index-D35w9RK9.js Mje reserved epitaxy segments",
    Component: EpitaxyNotFoundPage,
    match: (pathname) => startsWithPath(pathname, "/code/agents"),
  },
  {
    id: "code-remote-agents",
    path: "/code/remote-agents",
    title: "Remote agents",
    navKey: "new-session",
    kind: "epitaxy",
    sourceChunk: "index-D35w9RK9.js Mje reserved epitaxy segments",
    Component: EpitaxyNotFoundPage,
    match: (pathname) => startsWithPath(pathname, "/code/remote-agents"),
  },
  {
    id: "code-tasks-splat",
    path: "/code/tasks/*",
    title: "Not Found",
    navKey: "tasks",
    kind: "epitaxy",
    sourceChunk: "main router fallback",
    Component: EpitaxyPlainNotFoundPage,
    match: (pathname) => pathname.startsWith("/code/tasks/"),
  },
  {
    id: "code-pull-requests-splat",
    path: "/code/pull-requests/*",
    title: "Not Found",
    navKey: "tasks",
    kind: "epitaxy",
    sourceChunk: "main router fallback",
    Component: EpitaxyPlainNotFoundPage,
    match: (pathname) => pathname.startsWith("/code/pull-requests/"),
  },
  {
    id: "code-scheduled-new",
    path: "/code/scheduled/new",
    title: "新建定时任务",
    navKey: "scheduled",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: ScheduledTaskEditor,
  },
  {
    id: "code-scheduled-detail",
    path: "/code/scheduled/:taskId",
    title: "定时任务详情",
    navKey: "scheduled",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: ScheduledTaskDetail,
    match: (pathname) => startsWithPath(pathname, "/code/scheduled") && pathname !== "/code/scheduled" && pathname !== "/code/scheduled/new",
  },
  {
    id: "code-scheduled",
    path: "/code/scheduled",
    title: "定时任务",
    navKey: "scheduled",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: ScheduledTasks,
  },
  {
    id: "code-dispatch",
    path: "/code/dispatch",
    title: "协作调度",
    navKey: "dispatch",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + cd5a31703-B4nKQMBN.js",
    Component: DispatchPage,
  },
  {
    id: "code-dispatch-splat",
    path: "/code/dispatch/*",
    title: "Not Found",
    navKey: "dispatch",
    kind: "epitaxy",
    sourceChunk: "index-D35w9RK9.js Mje reserved epitaxy segments",
    Component: EpitaxyPlainNotFoundPage,
    match: (pathname) => startsWithPath(pathname, "/code/dispatch") && pathname !== "/code/dispatch",
  },
  {
    id: "code-tasks",
    path: "/code/tasks",
    title: "任务",
    navKey: "tasks",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + c5da7eb42-BqFpOdHJ.js",
    Component: TasksPage,
  },
  {
    id: "code-pull-requests",
    path: "/code/pull-requests",
    title: "Pull requests",
    navKey: "tasks",
    kind: "epitaxy",
    sourceChunk: "cf52a4cc1-CTW5yFbO.js + c5da7eb42-BqFpOdHJ.js",
    Component: EpitaxyNotFoundPage,
  },
  {
    id: "recents",
    path: "/recents",
    title: "Chats",
    navKey: "recents",
    kind: "epitaxy",
    sourceChunk: "c1b9abf13-BWGqUBhA.js",
    Component: RecentsPage,
  },
  {
    // Official ca0135 Ba residual: cowork/chat/home → "/chats" (View all from recents header).
    id: "chats",
    path: "/chats",
    title: "Chats",
    navKey: "recents",
    kind: "epitaxy",
    sourceChunk: "c1b9abf13-BWGqUBhA.js + ca0135bc5-Cab670j1.js",
    Component: RecentsPage,
  },
  {
    id: "projects-create",
    path: "/projects/create",
    title: "Create a project",
    navKey: "projects",
    kind: "epitaxy",
    sourceChunk: "c1b9abf13-BWGqUBhA.js + index-D35w9RK9.js",
    Component: ProjectCreatePage,
  },
  {
    id: "projects-no-permission",
    path: "/projects/no-permission",
    title: "Project access",
    navKey: "projects",
    kind: "epitaxy",
    sourceChunk: "c1b9abf13-BWGqUBhA.js",
    Component: ProjectsNoPermissionPage,
  },
  {
    id: "project-detail",
    path: "/project/:uuid",
    title: "Project",
    navKey: "projects",
    kind: "epitaxy",
    sourceChunk: "c1b9abf13-BWGqUBhA.js",
    Component: BlankProjectPage,
    match: (pathname) => startsWithPath(pathname, "/project"),
  },
  {
    id: "projects",
    path: "/projects",
    title: "项目",
    navKey: "projects",
    kind: "epitaxy",
    sourceChunk: "c1b9abf13-BWGqUBhA.js",
    Component: ProjectsPage,
  },
  /**
   * Official desktop Artifacts residual (index-D35w9RK9 / shared-24):
   *   _K = "/cowork-artifact"
   *   withSidebar: path "cowork-artifact" → qQt list; "cowork-artifact/$id" → UQt/kGt
   * Nav chrome still links "/artifacts/my" in places — product keeps aliases that
   * rewrite to the desktop residual path (not cloud studio Coming soon).
   */
  {
    id: "cowork-artifact-detail",
    path: "/cowork-artifact/:id",
    title: "Live artifacts",
    navKey: "artifacts",
    kind: "epitaxy",
    sourceChunk: "index-D35w9RK9.js qQt/UQt/kGt",
    Component: ArtifactsLibraryPage,
    match: (pathname) => /^\/cowork-artifact\/[^/]+/.test(pathname),
  },
  {
    id: "cowork-artifact",
    path: "/cowork-artifact",
    title: "Live artifacts",
    navKey: "artifacts",
    kind: "epitaxy",
    sourceChunk: "index-D35w9RK9.js qQt _K",
    Component: ArtifactsLibraryPage,
    match: (pathname) => pathname === "/cowork-artifact",
  },
  {
    id: "artifacts-my-alias",
    path: "/artifacts/my",
    title: "Live artifacts",
    navKey: "artifacts",
    kind: "epitaxy",
    sourceChunk: "index-D35w9RK9.js nav href /artifacts/my → desktop _K",
    Component: ArtifactsLibraryPage,
    match: (pathname) => pathname === "/artifacts/my" || pathname === "/artifacts/my/",
  },
  {
    id: "artifacts",
    path: "/artifacts",
    title: "Live artifacts",
    navKey: "artifacts",
    kind: "epitaxy",
    sourceChunk: "c1b9abf13-BWGqUBhA.js cloud studio; desktop uses CoworkArtifacts residual",
    Component: ArtifactsLibraryPage,
    match: (pathname) => startsWithPath(pathname, "/artifacts"),
  },
  { id: "space", path: "/space", title: "项目", navKey: "projects", kind: "epitaxy", sourceChunk: "ce28369f9-C9QQvDN-.js", Component: SpaceIndexPage },
  { id: "space-detail", path: "/space/:spaceId", title: "Project", navKey: "projects", kind: "epitaxy", sourceChunk: "ce28369f9-C9QQvDN-.js", Component: SpaceDetailPage, match: (pathname) => pathname.startsWith("/space/") },
  { id: "knowledge", path: "/knowledge", title: "Page not found", navKey: "new-session", kind: "epitaxy", sourceChunk: "c4829262c-BTq0Z261.js", Component: DFramePageNotFoundPage },
  { id: "meeting-assistant", path: "/meeting-assistant", title: "Page not found", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "c4829262c-BTq0Z261.js", Component: PageNotFound },
  { id: "analytics", path: "/analytics", title: "Analytics", navKey: "settings", kind: "settings", frame: "standalone", sourceChunk: "ca768caa9-D20-r2DS.js", Component: AnalyticsPage, match: (pathname) => startsWithPath(pathname, "/analytics") },
  ...publicRoutes,
  {
    id: "webcode-home",
    path: "/webcode",
    title: "Web Code",
    navKey: "code",
    kind: "code",
    frame: "standalone",
    sourceChunk: "c9500abe8-DTVxpCXN.js",
    Component: WebCodePage,
    match: (pathname) => startsWithPath(pathname, "/webcode"),
  },
  {
    id: "customize",
    path: "/customize",
    title: "自定义",
    navKey: "customize",
    kind: "customize",
    sourceChunk: "c63a78ed4-DmFZsHvd.js",
    Component: CustomizePage,
    match: (pathname) => startsWithPath(pathname, "/customize"),
  },
  {
    id: "settings",
    path: "/settings",
    title: "设置",
    navKey: "settings",
    kind: "settings",
    frame: "standalone",
    sourceChunk: "cf4f70727-a7CVSvFQ.js",
    Component: SettingsPage,
    match: (pathname) => startsWithPath(pathname, "/settings") || startsWithPath(pathname, "/admin-settings"),
  },
];

export const matchRoute = (pathname: string) => {
  const exact = routes.find((route) => route.path === pathname);
  if (exact) return exact;

  const custom = routes.find((route) => route.match?.(pathname));
  return custom ?? routes[0];
};
