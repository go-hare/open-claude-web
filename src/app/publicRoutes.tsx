import type { ComponentType } from "react";
import type { AppRoute, RouteViewProps } from "./routes";
import { lazyNamed } from "./lazyRoute";

type LazyRouteComponent = ComponentType<RouteViewProps>;

const loadAccessPages = () => import("../features/public/AccessPages");
const loadMarketingPages = () => import("../features/public/MarketingPages");

const ClaudeCodeInstallPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "ClaudeCodeInstallPage");
const ClaudeCodeOnboardNotFoundPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "ClaudeCodeOnboardNotFoundPage");
const DesktopTutorialPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "DesktopTutorialPage");
const NoOrganizationPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "NoOrganizationPage");
const OAuthDevicePage = lazyNamed<LazyRouteComponent>(loadAccessPages, "OAuthDevicePage");
const RedirectPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "RedirectPage");
const ReportedPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "ReportedPage");
const ServiceStatusPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "ServiceStatusPage");
const UnauthorizedPage = lazyNamed<LazyRouteComponent>(loadAccessPages, "UnauthorizedPage");

const LoginDesktopPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/public/LoginDesktop"),
  "LoginDesktopPage",
);
const DirectoryPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/public/DirectoryPage"),
  "DirectoryPage",
);
const ChromeInstalledPage = lazyNamed<LazyRouteComponent>(loadMarketingPages, "ChromeInstalledPage");
const ChromePage = lazyNamed<LazyRouteComponent>(loadMarketingPages, "ChromePage");
const DownloadPage = lazyNamed<LazyRouteComponent>(loadMarketingPages, "DownloadPage");
const SetupDesktop3pPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/setup3p/SetupDesktop3pPage"),
  "SetupDesktop3pPage",
);
const DeviceCodeVerifyPage = lazyNamed<LazyRouteComponent>(
  () => import("../features/setup3p/DeviceCodeVerifyPage"),
  "DeviceCodeVerifyPage",
);
const PageNotFound = lazyNamed<LazyRouteComponent>(
  () => import("../features/shared/PageNotFound"),
  "PageNotFound",
);

const startsWithPath = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export const publicRoutes: AppRoute[] = [
  // Official ion-dist residual:
  // - web LoginRoute (path:"login") is claude.ai email form when mainView is mN host
  // - product shell keeps open-claude-web; 1p logged-out uses LoginDesktop sVt/M5t chooser
  //   (index-D35w9RK9.js sVt + M5t + j5t; T5t portal is hide1p org-only overlay)
  // Not a 520×340 BrowserWindow — that residual is Verify sign-in code only.
  //
  // /task/new lives in routes.tsx as cowork-home (CoworkHome) — do not redeclare here
  // (would be dead exact-match after routes.tsx, or worse if order ever flips).
  {
    id: "login",
    path: "/login",
    title: "Sign in",
    navKey: "new-session",
    kind: "settings",
    frame: "standalone",
    sourceChunk: "index-D35w9RK9.js sVt/M5t/j5t LoginDesktop + EQt getLoginDesktop3pStatus",
    Component: LoginDesktopPage,
    match: (pathname) => pathname === "/login" || pathname.startsWith("/login/"),
  },
  {
    id: "setup-desktop-3p",
    path: "/setup-desktop-3p",
    title: "Configure third-party inference",
    navKey: "new-session",
    kind: "settings",
    frame: "standalone",
    sourceChunk: "c71860c77-D_5H5Q2a.js Hn SetupDesktop3pPage + c6f6cf4c2-Cu4nXqjL.js",
    Component: SetupDesktop3pPage,
    match: (pathname) => startsWithPath(pathname, "/setup-desktop-3p"),
  },
  {
    id: "device-code-verify",
    path: "/device-code-verify",
    title: "Sign in to continue",
    navKey: "new-session",
    kind: "settings",
    frame: "standalone",
    sourceChunk: "c71860c77-DxBWYQ9r.js DeviceCodeVerifyPage",
    Component: DeviceCodeVerifyPage,
    match: (pathname) => startsWithPath(pathname, "/device-code-verify"),
  },
  { id: "ask-your-org", path: "/ask-your-org", title: "Ask your org", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "ce28369f9-C9QQvDN-.js:2962-3034", Component: RedirectPage, match: (pathname) => startsWithPath(pathname, "/ask-your-org") },
  { id: "security-root", path: "/security", title: "Security", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "index-D35w9RK9.js Nls + live redirect", Component: RedirectPage },
  { id: "crawl-root", path: "/crawl", title: "Crawl", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "index-D35w9RK9.js Els + live redirect", Component: RedirectPage },
  { id: "oauth-code-success", path: "/oauth/code/success", title: "Sign in complete", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "c632c9594-Bv5AdbQY.js:1030 + live redirect", Component: RedirectPage },
  { id: "claude-code-desktop", path: "/claude-code-desktop", title: "Claude Code Desktop", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "index-D35w9RK9.js:Mds/Sds + live redirect", Component: RedirectPage, match: (pathname) => startsWithPath(pathname, "/claude-code-desktop") },
  { id: "org-discovery", path: "/org-discovery", title: "No organization", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "c632c9594-Bv5AdbQY.js OrgDiscoveryRoute + live redirect", Component: RedirectPage },
  { id: "no-organization", path: "/no-organization", title: "No organization", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "index-D35w9RK9.js no-organization", Component: NoOrganizationPage },
  { id: "downloads", path: "/downloads", title: "Page not found", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "Jis DownloadsRoute + live PageNotFound", Component: PageNotFound },
  { id: "download", path: "/download", title: "Download Claude", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "cc20c35ef-B3ddEnqR.js DownloadRoute", Component: DownloadPage },
  { id: "desktop-tutorial", path: "/desktop/tutorial", title: "Quick Entry", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "index-D35w9RK9.js desktop/tutorial", Component: DesktopTutorialPage },
  { id: "chrome-installed", path: "/chrome/installed", title: "Claude in Chrome", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "cc20c35ef-B3ddEnqR.js ChromeInstalledRoute", Component: ChromeInstalledPage },
  { id: "chrome", path: "/chrome", title: "Claude in Chrome", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "cc20c35ef-B3ddEnqR.js ChromeRoute", Component: ChromePage },
  { id: "claude-code-install-redirect", path: "/claude-code-install", title: "Claude Code install", navKey: "code", kind: "settings", frame: "standalone", sourceChunk: "cc20c35ef-B3ddEnqR.js ClaudeCodeInstallRedirectRoute", Component: RedirectPage },
  { id: "claude-code-install", path: "/claude-code/install", title: "Claude Code install", navKey: "code", kind: "settings", frame: "standalone", sourceChunk: "ce985dfcc-DXgu_A6d.js function M", Component: ClaudeCodeInstallPage },
  { id: "claude-code-onboard", path: "/claude-code/onboard/:shortCode", title: "Link not found", navKey: "code", kind: "settings", frame: "standalone", sourceChunk: "cc20c35ef-B3ddEnqR.js:Ys", Component: ClaudeCodeOnboardNotFoundPage, match: (pathname) => pathname.startsWith("/claude-code/onboard/") },
  { id: "directory", path: "/directory", title: "Directory", navKey: "new-session", kind: "epitaxy", sourceChunk: "index-D35w9RK9.js directory", Component: DirectoryPage, match: (pathname) => startsWithPath(pathname, "/directory") },
  { id: "restricted-submit", path: "/restricted/submit", title: "Claude will return soon", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "index-D35w9RK9.js restricted submit", Component: ServiceStatusPage },
  { id: "restricted", path: "/restricted", title: "Claude will return soon", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "index-D35w9RK9.js restricted", Component: ServiceStatusPage },
  { id: "maintenance", path: "/maintenance", title: "Claude will return soon", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "c632c9594-Bv5AdbQY.js:3822", Component: ServiceStatusPage },
  { id: "unauthorized", path: "/unauthorized", title: "Unauthorized", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "c632c9594-Bv5AdbQY.js:3830-3831", Component: UnauthorizedPage },
  { id: "reported", path: "/reported", title: "Thanks for your report", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "c632c9594-Bv5AdbQY.js:3825", Component: ReportedPage },
  { id: "oauth-device", path: "/oauth/device", title: "Confirm sign-in", navKey: "new-session", kind: "settings", frame: "standalone", sourceChunk: "c632c9594-Bv5AdbQY.js:922-951", Component: OAuthDevicePage },
];
