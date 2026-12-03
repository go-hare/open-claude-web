import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { MotionConfig } from "motion/react";
import {
  isReducedMotionActive,
  MOTION_MODE_CHANGE_EVENT,
} from "../features/settings/appearanceSettings";
import { lazyNamed } from "./lazyRoute";
import { matchRoute } from "./routes";
import { isDesktopBridgeMissingInElectron } from "../adapters/desktopBridge";
import { subscribeResponseCompletionEvents } from "../features/settings/responseCompletionNotify";
import {
  officialDirectoryStore,
  useOfficialDirectoryStore,
} from "../features/customize/directory/officialDirectoryStore";
import { officialWorktreeDisposalStore } from "../shell/officialWorktreeDisposalStore";
import {
  parseSettingsHash,
  parseSettingsPath,
  settingsHashFor,
} from "../features/settings/settingsPath";
import {
  settingsModalStore,
  tryOpenSettingsModalFromPath,
} from "../features/settings/settingsModalStore";
import { readPersistedFrameMode } from "../stores/frameStoreHelpers";
import {
  accountDetailsFromBootstrap,
  bootstrapUrls,
  useDesktopCoworkAccountSync,
} from "./useDesktopCoworkAccountSync";
import { useDesktopQuickEntryRecentChatsSync } from "./useDesktopQuickEntryRecentChatsSync";
import { useDesktopQuickEntrySubmit } from "./useDesktopQuickEntrySubmit";
import { useDirectMcpStatusHydrate } from "./useDirectMcpStatusHydrate";
import { useApplyRelaunchFromSetup } from "../shell/useApplyRelaunchFromSetup";
import { desktopBridge } from "../adapters/desktopBridge";
import { queryClient } from "./queryClient";
import { BOOTSTRAP_QUERY_KEY } from "../features/settings/bootstrapQuery";
import { EPITAXY_ACTION_CENTER_SESSIONS_QUERY_KEY } from "../features/epitaxy/epitaxyActionCenterState";
import { useOfficialCodeSessionMetaSync } from "../features/epitaxy/session/useOfficialCodeSessionMetaSync";

const BootstrapConnectionErrorPage = lazyNamed<
  typeof import("../features/public/AccessPages").BootstrapConnectionErrorPage
>(() => import("../features/public/AccessPages"), "BootstrapConnectionErrorPage");
const LoginDesktopT5tPortal = lazyNamed<
  typeof import("../features/public/LoginDesktop").LoginDesktopT5tPortal
>(() => import("../features/public/LoginDesktop"), "LoginDesktopT5tPortal");
const DesktopFrame = lazyNamed<typeof import("../shell/DesktopFrame").DesktopFrame>(
  () => import("../shell/DesktopFrame"),
  "DesktopFrame",
);
const DirectoryModal = lazyNamed<
  typeof import("../features/customize/directory/DirectoryModal").DirectoryModal
>(() => import("../features/customize/directory/DirectoryModal"), "DirectoryModal");
const OfficialWorktreeDisposalDialog = lazyNamed<
  typeof import("../shell/OfficialWorktreeDisposalDialog").OfficialWorktreeDisposalDialog
>(() => import("../shell/OfficialWorktreeDisposalDialog"), "OfficialWorktreeDisposalDialog");
const OfficialPierreWorkerPool = lazyNamed<
  typeof import("../features/epitaxy/diff/OfficialPierreWorkerPool").OfficialPierreWorkerPool
>(() => import("../features/epitaxy/diff/OfficialPierreWorkerPool"), "OfficialPierreWorkerPool");
const SettingsModal = lazyNamed<
  typeof import("../features/settings/SettingsModal").SettingsModal
>(() => import("../features/settings/SettingsModal"), "SettingsModal");

const routeSkeleton = <div className="h-full w-full bg-surface-1" data-route-skeleton="true" />;

type InteractiveAuthStoreLike = {
  getState?: () => Promise<{ needsAuth?: boolean } | null> | { needsAuth?: boolean } | null;
  onStateChange?: (listener: (state: { needsAuth?: boolean } | null) => void) => (() => void) | void;
};

function useInteractiveAuthNeedsAuth(): boolean {
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    const store = (
      window as unknown as {
        "claude.web"?: {
          LocalAgentModeSessions?: { interactiveAuthStore?: InteractiveAuthStoreLike };
        };
      }
    )["claude.web"]?.LocalAgentModeSessions?.interactiveAuthStore;
    if (!store?.getState) return;

    let cancelled = false;
    void Promise.resolve(store.getState())
      .then((value) => {
        if (!cancelled) setNeedsAuth(Boolean(value && typeof value === "object" && value.needsAuth));
      })
      .catch(() => {
        if (!cancelled) setNeedsAuth(false);
      });
    const unsub = store.onStateChange?.((next) => {
      if (!cancelled) setNeedsAuth(Boolean(next && typeof next === "object" && next.needsAuth));
    });
    return () => {
      cancelled = true;
      if (typeof unsub === "function") unsub();
    };
  }, []);

  return needsAuth;
}

const getLocation = () => window.location.pathname + window.location.search;

const subscribeLocation = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  window.addEventListener("app:navigation", onChange);

  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener("app:navigation", onChange);
  };
};

/**
 * Official ion-dist residual (index-D35w9RK9.js Pos `/`):
 *   isLoggedOut && !bootstrapFailed → navigate /login
 * Product: bootstrap account.uuid missing ⇒ logged out (1p residual).
 * Skip gate for public auth routes so /login itself is reachable.
 */
const LOGIN_GATE_EXEMPT = new Set([
  "/login",
  "/setup-desktop-3p",
  "/device-code-verify",
  "/oauth/device",
  "/oauth/code/success",
  "/restricted",
  "/restricted/submit",
  "/maintenance",
  "/unauthorized",
  "/reported",
  "/no-organization",
]);

function isLoginGateExempt(pathname: string): boolean {
  if (LOGIN_GATE_EXEMPT.has(pathname)) return true;
  return pathname.startsWith("/login/");
}

function isSecondaryUtilityRoute(pathname: string): boolean {
  return (
    pathname === "/setup-desktop-3p" ||
    pathname.startsWith("/setup-desktop-3p/") ||
    pathname === "/device-code-verify" ||
    pathname.startsWith("/device-code-verify/")
  );
}

function StandaloneUtilityRouteShell({ locationKey }: { locationKey: string }) {
  const route = useMemo(() => matchRoute(window.location.pathname), [locationKey]);
  const navigate = useCallback((path: string) => {
    const dest = path.startsWith("/") ? path : `${window.location.pathname}${window.location.search}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (dest === current) return;
    window.history.pushState({}, "", dest);
    window.dispatchEvent(new Event("app:navigation"));
  }, []);
  return (
    <Suspense fallback={routeSkeleton}>
      <route.Component route={route} onNavigate={navigate} />
    </Suspense>
  );
}

export function App() {
  const locationKey = useSyncExternalStore(subscribeLocation, getLocation);
  if (isSecondaryUtilityRoute(window.location.pathname)) {
    return <StandaloneUtilityRouteShell locationKey={locationKey} />;
  }
  return <MainAppShell locationKey={locationKey} />;
}

function MainAppShell({ locationKey }: { locationKey: string }) {
  useDesktopCoworkAccountSync();
  // Official ion-dist residual: feed Quick Entry bottom recent-chat list (setRecentChats).
  useDesktopQuickEntryRecentChatsSync();
  // Official B0t residual: KI.onOnQuickEntrySubmit → q0t process payload.
  useDesktopQuickEntrySubmit();
  // Residual Rrs: Direct MCP status subscribe + initial getDirectMcpServerStatuses.
  useDirectMcpStatusHydrate();
  // Recents-only buckets (no De sub): keep isRunning/meta from session_updated / stopped.
  useOfficialCodeSessionMetaSync();
  // Setup Apply → close small window → main SPA apply countdown → process relaunch.
  const { overlay: applyRelaunchOverlay } = useApplyRelaunchFromSetup();
  useEffect(() => subscribeResponseCompletionEvents(), []);
  const settingsModalSection = settingsModalStore((s) => s.section);
  const [settingsModalMounted, setSettingsModalMounted] = useState(
    () =>
      settingsModalStore.getState().section !== null ||
      parseSettingsHash(window.location.hash) !== null,
  );
  useEffect(() => {
    if (settingsModalSection !== null) setSettingsModalMounted(true);
  }, [settingsModalSection]);
  useEffect(() => {
    settingsModalStore.getState().setMounted(true);
    const parsed = parseSettingsHash(window.location.hash);
    if (parsed && settingsModalStore.getState().section === null) {
      settingsModalStore.getState().open(parsed.section, parsed.subpath);
    }
    return () => {
      settingsModalStore.getState().setMounted(false);
    };
  }, []);
  useEffect(() => {
    if (settingsModalMounted) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "," || event.altKey || event.shiftKey) return;
      if (!event.metaKey && !event.ctrlKey) return;
      event.preventDefault();
      settingsModalStore.getState().open("general");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsModalMounted]);

  const directoryModalOpen = useOfficialDirectoryStore((s) => s.isOpen);
  const [directoryModalMounted, setDirectoryModalMounted] = useState(
    () =>
      officialDirectoryStore.getState().isOpen ||
      new URLSearchParams(window.location.search).has("directory-open"),
  );
  useEffect(() => {
    if (directoryModalOpen) setDirectoryModalMounted(true);
  }, [directoryModalOpen]);

  const worktreeDisposalPending = useSyncExternalStore(
    (listener) => officialWorktreeDisposalStore.subscribe(listener),
    () => officialWorktreeDisposalStore.getState().pending !== null,
    () => false,
  );
  const interactiveAuthNeedsAuth = useInteractiveAuthNeedsAuth();
  const [reducedMotion, setReducedMotion] = useState(isReducedMotionActive);
  useEffect(() => {
    const update = () => setReducedMotion(isReducedMotionActive());
    window.addEventListener(MOTION_MODE_CHANGE_EVENT, update);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    media.addEventListener("change", update);
    return () => {
      window.removeEventListener(MOTION_MODE_CHANGE_EVENT, update);
      media.removeEventListener("change", update);
    };
  }, []);
  const route = useMemo(() => {
    const pathname = window.location.pathname;
    // Official Qs: /settings* on desktop opens O5 modal and replace to origin#settings/…
    // Do not paint SettingsDFrame standalone over the shell.
    const parsed = parseSettingsPath(pathname);
    if (parsed) {
      const home = readPersistedFrameMode() === "cowork" ? "/task/new" : "/code";
      return matchRoute(home);
    }
    return matchRoute(pathname);
  }, [locationKey]);
  const [loginGate, setLoginGate] = useState<"pending" | "logged_out" | "signed_in" | "unknown">(
    "pending",
  );
  // While revalidating bootstrap after soft leave/sign-out, keep prior UI mounted.
  // Forcing gate→pending painted a blank frame (user-visible flash).
  const [bootstrapInFlight, setBootstrapInFlight] = useState(true);

  const navigate = useCallback((path: string) => {
    // Official B0t/P5: /settings* while SettingsModal mounted → open section, keep frame.
    const hashIndex = path.indexOf("#");
    const withoutHash = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
    const destHash = hashIndex >= 0 ? path.slice(hashIndex) : "";
    const pathnameOnly = withoutHash.split("?")[0] ?? withoutHash;
    if (parseSettingsPath(pathnameOnly)) {
      if (tryOpenSettingsModalFromPath(path) || settingsModalStore.getState().mounted) {
        const parsed = parseSettingsPath(pathnameOnly);
        if (parsed) settingsModalStore.getState().open(parsed.section, parsed.subpath);
        return;
      }
    }
    // pushState does not fire hashchange. Close overlay and drop leftover #settings.
    if (!parseSettingsHash(destHash) && settingsModalStore.getState().section !== null) {
      settingsModalStore.getState().close();
    }
    const destPathSearch = withoutHash.startsWith("/")
      ? withoutHash
      : `${window.location.pathname}${window.location.search}`;
    const next = destHash ? `${destPathSearch}${destHash}` : destPathSearch;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next === current) return;
    window.history.pushState({}, "", next);
    window.dispatchEvent(new Event("app:navigation"));
  }, []);

  /**
   * Official Qs (cf4f70727): when modal GB is on, /settings* replace to origin#settings/{section}
   * and openFromRoute. Product always uses the desktop modal (claude_ai_sumac equivalent).
   */
  useLayoutEffect(() => {
    if (loginGate !== "signed_in") return;
    const parsed = parseSettingsPath(window.location.pathname);
    if (!parsed) return;
    const home = readPersistedFrameMode() === "cowork" ? "/task/new" : "/code";
    const { search } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      `${home}${search}${settingsHashFor(parsed.section, parsed.subpath)}`,
    );
    settingsModalStore.getState().openFromRoute(parsed.section, parsed.subpath);
    window.dispatchEvent(new Event("app:navigation"));
  }, [locationKey, loginGate]);

  // Re-resolve on locationKey and after setDeploymentMode (clear/3p) soft path.
  // Official process relaunch reloads bootstrap; product SPA must re-fetch or
  // shell stays signed_in with account null (clear) / bounce login (3p early leave).
  // Do NOT wipe loginGate to pending on every nav — blank flash. Hold prior UI.
  const [authEpoch, setAuthEpoch] = useState(0);
  useEffect(() => {
    const bump = () => setAuthEpoch((n) => n + 1);
    window.addEventListener("app:deployment-mode-changed", bump);
    // LoginDesktop 3p leave: mark signed_in immediately so /task/new is not
    // still painted as LoginDesktop while bootstrap revalidate is in flight.
    const onSignedIn = () => {
      setLoginGate("signed_in");
      setBootstrapInFlight(false);
      setAuthEpoch((n) => n + 1);
    };
    // Sign-out / clear: force logged_out so shell cannot stick with account null.
    const onLoggedOut = () => {
      queryClient.removeQueries({ queryKey: BOOTSTRAP_QUERY_KEY });
      setLoginGate("logged_out");
      setBootstrapInFlight(false);
      setAuthEpoch((n) => n + 1);
    };
    window.addEventListener("app:auth-signed-in", onSignedIn);
    window.addEventListener("app:auth-logged-out", onLoggedOut);
    // Official Custom3pSetup bootstrapState store push after pot/jsA write.
    const setup = window["claude.settings"]?.Custom3pSetup as
      | { onBootstrapState_$store$_update?: (cb: () => void) => (() => void) | void }
      | undefined;
    const unsub = setup?.onBootstrapState_$store$_update?.(bump);
    return () => {
      window.removeEventListener("app:deployment-mode-changed", bump);
      window.removeEventListener("app:auth-signed-in", onSignedIn);
      window.removeEventListener("app:auth-logged-out", onLoggedOut);
      if (typeof unsub === "function") unsub();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setBootstrapInFlight(true);
    // Official vn sessions load in parallel with account (Go) — warm Pw list before
    // Code Tw first paint so greetEmpty is not forced false on hard reload.
    void queryClient.prefetchQuery({
      queryKey: EPITAXY_ACTION_CENTER_SESSIONS_QUERY_KEY,
      queryFn: async () => {
        try {
          return await desktopBridge.LocalSessions.list();
        } catch {
          return [];
        }
      },
      staleTime: 30_000,
    });
    void (async () => {
      try {
        let payload: unknown = null;
        for (const url of bootstrapUrls()) {
          try {
            const response = await fetch(url, {
              credentials: "include",
              signal: controller.signal,
              cache: "no-store",
            });
            if (!response.ok) continue;
            const contentType = response.headers.get("content-type") || "";
            if (contentType.includes("json")) {
              payload = await response.json();
              break;
            }
            const text = await response.text();
            if (text.startsWith("{") || text.startsWith("[")) {
              payload = JSON.parse(text) as unknown;
              break;
            }
          } catch {
            /* try next */
          }
        }
        if (controller.signal.aborted) return;
        if (!payload) {
          setLoginGate("unknown");
          setBootstrapInFlight(false);
          return;
        }
        // Seed shared bootstrap cache so Code Tw (Go residual) reads account.display_name
        // synchronously after login-gate fetch — no second CodeGreeting-only effect.
        if (payload && typeof payload === "object") {
          queryClient.setQueryData(BOOTSTRAP_QUERY_KEY, payload as Record<string, unknown>);
        }
        const details = accountDetailsFromBootstrap(payload);
        setLoginGate(details.isLoggedOut ? "logged_out" : "signed_in");
        setBootstrapInFlight(false);
      } catch {
        if (!controller.signal.aborted) {
          setLoginGate("unknown");
          setBootstrapInFlight(false);
        }
      }
    })();
    return () => controller.abort();
  }, [locationKey, authEpoch]);

  // useLayoutEffect: commit URL to /login before child LoginDesktop jn effects run.
  // useEffect would leave one paint of LoginDesktop under /task/new → Strict cleanup
  // restores 1200 while chooser is still up (Win soft 3p grow flash).
  useLayoutEffect(() => {
    // Official soft leave: wait for bootstrap result before bouncing /task/new → /login.
    if (bootstrapInFlight) return;
    if (loginGate !== "logged_out") return;
    const pathname = window.location.pathname;
    if (isLoginGateExempt(pathname)) return;
    const returnTo = `${pathname}${window.location.search}`;
    const target =
      returnTo && returnTo !== "/" && returnTo !== "/login"
        ? `/login?returnTo=${encodeURIComponent(returnTo)}`
        : "/login";
    if (window.location.pathname === "/login") return;
    window.history.replaceState({}, "", target);
    window.dispatchEvent(new Event("app:navigation"));
  }, [loginGate, locationKey, bootstrapInFlight]);

  /**
   * Official ion-dist `B0t` residual:
   * QI?.onNavigate?.(path => {
   *   if path === "/submit_quick_entry" → quick-entry submit residual
   *   if path.startsWith("/settings") && settings modal mounted → P5(section)
   *   else router.push(path)
   * })
   * Our settings are full routes (not O5 modal), so always navigate(path).
   * Main menu Settings: asar XC.dispatchNavigate only → this event (no softNavigate).
   */
  useEffect(() => {
    const navigation = window["claude.web"]?.Navigation as
      | {
          onNavigate?: (cb: (path: string) => void) => (() => void) | void;
          navigate?: (cb: (path: string) => void) => (() => void) | void;
        }
      | undefined;
    if (!navigation?.onNavigate && !navigation?.navigate) return;

    const onNav = (path: string) => {
      // Official B0t: /submit_quick_entry is not a router push.
      if (!path || path === "/submit_quick_entry") return;
      // Official: if settings modal already mounted, open section in-place (O5/P5).
      if (tryOpenSettingsModalFromPath(path)) return;
      navigate(path);
    };
    const subscribe = navigation.onNavigate ?? navigation.navigate;
    return subscribe?.(onNav) ?? undefined;
  }, [navigate]);

  /**
   * Official ion-dist `iXt` residual:
   * `MenuEvents.onCloseWindow` → cancelable `claude:close-window`, else WindowControl.close.
   * Windows File → Close Window (asar `dst` → MenuEvents.closeWindow).
   */
  useEffect(() => {
    const menuEvents = window["claude.web"]?.MenuEvents as
      | {
          onCloseWindow?: (cb: () => void) => (() => void) | void;
          closeWindow?: (cb: () => void) => (() => void) | void;
        }
      | undefined;
    if (!menuEvents?.onCloseWindow && !menuEvents?.closeWindow) return;

    const onClose = () => {
      const event = new CustomEvent("claude:close-window", { cancelable: true });
      window.dispatchEvent(event);
      if (event.defaultPrevented) return;
      void window["claude.web"]?.WindowControl?.close?.();
    };
    const subscribe = menuEvents.onCloseWindow ?? menuEvents.closeWindow;
    return subscribe?.(onClose) ?? undefined;
  }, []);

  if (route.frame === "standalone") {
    // Official $8t is globally mounted in the signed-in shell (index-D35w9RK9.js
    // a.jsx($8t,{})). Official /customize is jos under gos `_withSidebar` → Urs
    // DesktopFrame (Brs B4). Settings stays product-standalone; still open HT
    // DirectoryModal from el/o7t/qCt. Settings is overlay, not this standalone branch.
    return (
      <>
        <Suspense fallback={routeSkeleton}>
          <route.Component route={route} onNavigate={navigate} />
        </Suspense>
        {directoryModalMounted ? (
          <Suspense fallback={null}>
            <DirectoryModal />
          </Suspense>
        ) : null}
        {settingsModalMounted ? (
          <Suspense fallback={null}>
            <SettingsModal />
          </Suspense>
        ) : null}
        {applyRelaunchOverlay}
      </>
    );
  }

  if (isDesktopBridgeMissingInElectron) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg-000 px-6 text-text-100">
        <section className="max-w-[520px] rounded-r6 bg-bg-100 p-6 shadow-[var(--df-shadow-card)]">
          <h1 className="text-title text-t9">桌面通信桥未加载</h1>
          <p className="mt-3 text-body text-t7">
            当前页面运行在 Electron 内，但没有检测到官方 preload 暴露的 claude.web / claude.settings。请先构建 preload，再重启桌面客户端。
          </p>
        </section>
      </main>
    );
  }

  // Official Pos residual (index-D35w9RK9): only after bootstrap knows isLoggedOut → /login.
  // Do not mount DesktopFrame with a null account. While history catches up, render
  // LoginDesktop directly (same end state as replaceState → /login).
  if (loginGate === "logged_out" && !isLoginGateExempt(window.location.pathname)) {
    const loginRoute = matchRoute("/login");
    return (
      <>
        <Suspense fallback={routeSkeleton}>
          <loginRoute.Component route={loginRoute} onNavigate={navigate} />
        </Suspense>
        {applyRelaunchOverlay}
      </>
    );
  }

  // Official does NOT paint LoginDesktop while auth is still pending.
  // Product bug: pending → LoginDesktop on shell routes (/task/new etc.) forced
  // useLoginWindowSize 600×600, then bootstrap signed_in (3p synthetic account)
  // remounted DesktopFrame + resize 1200×800 → "login window then flash to main".
  // Pending here is brief null over createMainWindow backgroundColor (I8) — residual-like.
  if (loginGate === "pending") {
    // Still mount apply overlay so Setup→Relaunch can paint over blank shell if needed.
    return <>{applyRelaunchOverlay}</>;
  }

  // Official Vis/Pos bootstrapFailed → Yrs connection error (not main shell).
  // Product loginGate "unknown": /api/bootstrap returned no usable JSON.
  // Never mount DesktopFrame without a resolved identity.
  if (loginGate === "unknown") {
    return (
      <>
        <Suspense fallback={routeSkeleton}>
          <BootstrapConnectionErrorPage />
        </Suspense>
        {applyRelaunchOverlay}
      </>
    );
  }

  // Official kI wraps Code shell with `sg` (PierreWorkerPool) once for the mode.
  // Keep pool outside route.Component so /code/:id A→B does not remount workers.
  const main = (
    <Suspense fallback={routeSkeleton}>
      <route.Component route={route} onNavigate={navigate} />
    </Suspense>
  );
  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <Suspense fallback={routeSkeleton}>
        <DesktopFrame currentRoute={route} onNavigate={navigate}>
          {route.kind === "code" ? (
            <Suspense fallback={routeSkeleton}>
              <OfficialPierreWorkerPool>{main}</OfficialPierreWorkerPool>
            </Suspense>
          ) : (
            main
          )}
        </DesktopFrame>
      </Suspense>
      {/* Official T5t: org force-login overlay when interactiveAuth.needsAuth (hide1p). */}
      {interactiveAuthNeedsAuth ? (
        <Suspense fallback={null}>
          <LoginDesktopT5tPortal />
        </Suspense>
      ) : null}
      {/* Official $8t DirectoryModal — HT.open("plugins") from customize / cowork add. */}
      {directoryModalMounted ? (
        <Suspense fallback={null}>
          <DirectoryModal />
        </Suspense>
      ) : null}
      {/* Official VYt: $Yt uncommitted worktree disposal confirm (archive/delete). */}
      {worktreeDisposalPending ? (
        <Suspense fallback={null}>
          <OfficialWorktreeDisposalDialog />
        </Suspense>
      ) : null}
      {/* Official Ois/Ris SettingsModal (cc011544b) — overlay, not SettingsDFrame. */}
      {settingsModalMounted ? (
        <Suspense fallback={null}>
          <SettingsModal />
        </Suspense>
      ) : null}
      {applyRelaunchOverlay}
    </MotionConfig>
  );
}
