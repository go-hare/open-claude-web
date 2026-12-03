import { useCallback, useEffect, useState } from "react";
import type { RouteViewProps } from "../../app/routes";
import { useCurrentLocale } from "../../i18n/footerMenuMessages";
import { setup3pBridge } from "./setup3pBridge";

/**
 * Official Claude starburst mark (Lce / Mi size=32 in c71860c77-DxBWYQ9r.js).
 */
function ClaudeLogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 text-accent-brand"
      aria-hidden
    >
      <path
        className="fill-current"
        d="m19.6 66.5 19.7-11 .3-1-.3-.5h-1l-3.3-.2-11.2-.3L14 53l-9.5-.5-2.4-.5L0 49l.2-1.5 2-1.3 2.9.2 6.3.5 9.5.6 6.9.4L38 49.1h1.6l.2-.7-.5-.4-.4-.4L29 41l-10.6-7-5.6-4.1-3-2-1.5-2-.6-4.2 2.7-3 3.7.3.9.2 3.7 2.9 8 6.1L37 36l1.5 1.2.6-.4.1-.3-.7-1.1L33 25l-6-10.4-2.7-4.3-.7-2.6c-.3-1-.4-2-.4-3l3-4.2L28 0l4.2.6L33.8 2l2.6 6 4.1 9.3L47 29.9l2 3.8 1 3.4.3 1h.7v-.5l.5-7.2 1-8.7 1-11.2.3-3.2 1.6-3.8 3-2L61 2.6l2 2.9-.3 1.8-1.1 7.7L59 27.1l-1.5 8.2h.9l1-1.1 4.1-5.4 6.9-8.6 3-3.5L77 13l2.3-1.8h4.3l3.1 4.7-1.4 4.9-4.4 5.6-3.7 4.7-5.3 7.1-3.2 5.7.3.4h.7l12-2.6 6.4-1.1 7.6-1.3 3.5 1.6.4 1.6-1.4 3.4-8.2 2-9.6 2-14.3 3.3-.2.1.2.3 6.4.6 2.8.2h6.8l12.6 1 3.3 2 1.9 2.7-.3 2-5.1 2.6-6.8-1.6-16-3.8-5.4-1.3h-.8v.4l4.6 4.5 8.3 7.5L89 80.1l.5 2.4-1.3 2-1.4-.2-9.2-7-3.6-3-8-6.8h-.5v.7l1.8 2.7 9.8 14.7.5 4.5-.7 1.4-2.6 1-2.7-.6-5.8-8-6-9-4.7-8.2-.5.4-2.9 30.2-1.3 1.5-3 1.2-2.5-2-1.4-3 1.4-6.2 1.6-8 1.3-6.4 1.2-7.9.7-2.6v-.2H49L43 72l-9 12.3-7.2 7.6-1.7.7-3-1.5.3-2.8L24 86l10-12.8 6-7.9 4-4.6-.1-.5h-.3L17.2 77.4l-4.7.6-2-2 .2-3 1-1 8-5.5Z"
      />
    </svg>
  );
}

/**
 * Route: /device-code-verify
 * 1:1 native implementation of official 2.31226.1 c71860c77-DxBWYQ9r.js.
 */
export function DeviceCodeVerifyPage(_props: RouteViewProps) {
  const locale = useCurrentLocale();
  const isZh = locale.startsWith("zh");
  const [bootstrapCode, setBootstrapCode] = useState<string | null>(null);
  const [interactiveCode, setInteractiveCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void setup3pBridge
      .getInitialBootstrapStateState()
      .then((state) => {
        if (cancelled) return;
        const next =
          typeof state?.pendingUserCode === "string" && state.pendingUserCode.trim()
            ? state.pendingUserCode.trim()
            : null;
        setBootstrapCode(next);
      })
      .catch(() => {});

    void setup3pBridge
      .getInteractiveAuthPendingCode()
      .then((code) => {
        if (!cancelled) setInteractiveCode(code);
      })
      .catch(() => {});

    const unsubBootstrap = setup3pBridge.subscribeBootstrapState((state) => {
      if (cancelled) return;
      const next =
        typeof state?.pendingUserCode === "string" && state.pendingUserCode.trim()
          ? state.pendingUserCode.trim()
          : null;
      setBootstrapCode(next);
    });

    const unsubInteractive = setup3pBridge.subscribeInteractiveAuthPendingCode((code) => {
      if (!cancelled) setInteractiveCode(code);
    });

    return () => {
      cancelled = true;
      unsubBootstrap();
      unsubInteractive();
    };
  }, []);

  const code = bootstrapCode ?? interactiveCode;

  const onReopen = useCallback(() => {
    void setup3pBridge.triggerInteractiveAuth().catch(() => {});
  }, []);

  const heading = code
    ? isZh
      ? "登录以继续"
      : "Sign in to continue"
    : isZh
      ? "正在等待登录…"
      : "Waiting for sign-in…";
  const hint = isZh
    ? "在浏览器中输入此验证码以完成登录。"
    : "Use this code in your browser to finish signing in.";
  const openLabel = isZh ? "重新打开登录页面" : "Reopen sign-in page";

  return (
    <div
      className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-surface-1 p-6 text-center"
      data-testid="device-code-verify-root"
    >
      <ClaudeLogoMark size={32} />
      <div role="status" className="contents">
        <h1 className="text-sm font-medium text-secondary">{heading}</h1>
      </div>
      {code ? (
        <>
          <div
            aria-describedby="device-code-hint"
            className="rounded-lg border-0.5 bg-surface-3 px-4 py-2 font-mono text-2xl tracking-[0.3em] text-primary"
          >
            {code}
          </div>
          <p
            id="device-code-hint"
            className="max-w-xs text-balance text-xs leading-normal text-muted"
          >
            {hint}
          </p>
          <button
            type="button"
            onClick={onReopen}
            className="mt-2 rounded-lg bg-fill-primary px-5 py-2 text-sm font-medium text-bg-000 hover:opacity-90"
          >
            {openLabel}
          </button>
        </>
      ) : null}
    </div>
  );
}
