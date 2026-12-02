export type DesktopDeviceClass = "mac" | "windows" | "linux" | "unknown";

export type DesktopBootSnapshot = {
  features: Record<string, unknown>;
  managedConfig: Record<string, unknown>;
  enterpriseConfig: Record<string, unknown>;
  telemetryConfig: Record<string, unknown>;
  deviceClass: DesktopDeviceClass;
  preferredLanguages: string[];
};

export type DesktopBootGlobalSource = {
  desktopBootFeatures?: unknown;
  desktopFeatures?: unknown;
  desktopManagedConfig?: unknown;
  desktopEnterpriseConfig?: unknown;
  desktopTelemetryConfig?: unknown;
  desktopDeviceClass?: unknown;
  desktopPreferredLanguages?: unknown;
  process?: {
    platform?: unknown;
  };
  navigator?: {
    userAgent?: unknown;
    languages?: unknown;
    language?: unknown;
  };
};

declare global {
  interface Window {
    desktopBootFeatures?: Record<string, unknown>;
    desktopFeatures?: Record<string, unknown>;
    desktopManagedConfig?: Record<string, unknown>;
    desktopEnterpriseConfig?: Record<string, unknown>;
    desktopTelemetryConfig?: Record<string, unknown>;
    desktopDeviceClass?: DesktopDeviceClass | string;
    desktopPreferredLanguages?: string[];
  }
}

function resolveBootHost(source?: DesktopBootGlobalSource): {
  host: DesktopBootGlobalSource;
  nav?: DesktopBootGlobalSource["navigator"];
} {
  if (source !== undefined) {
    return { host: source, nav: source.navigator };
  }
  const host = (typeof window !== "undefined" ? window : globalThis) as unknown as DesktopBootGlobalSource;
  const nav = host.navigator ?? (typeof navigator !== "undefined" ? navigator : undefined);
  return { host, nav };
}

function asPlainRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  return { ...(value as Record<string, unknown>) };
}

function normalizeDeviceClass(value: unknown): DesktopDeviceClass | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "mac" || normalized === "macos" || normalized === "darwin") return "mac";
  if (normalized === "windows" || normalized === "win32" || normalized === "win") return "windows";
  if (normalized === "linux") return "linux";
  if (normalized === "unknown") return "unknown";
  return null;
}

function detectDeviceClassFromPlatform(platform: unknown): DesktopDeviceClass | null {
  if (typeof platform !== "string") return null;
  const normalized = platform.trim().toLowerCase();
  if (normalized === "darwin") return "mac";
  if (normalized === "win32") return "windows";
  if (normalized === "linux") return "linux";
  return null;
}

function detectDeviceClassFromUserAgent(userAgent: unknown): DesktopDeviceClass | null {
  if (typeof userAgent !== "string" || userAgent.length === 0) return null;
  if (/macintosh|mac os|darwin/i.test(userAgent)) return "mac";
  if (/windows|win32|win64|wow64/i.test(userAgent)) return "windows";
  if (/linux|x11/i.test(userAgent)) return "linux";
  return null;
}

function normalizeLanguageList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (trimmed.length > 0) result.push(trimmed);
  }
  return result;
}

export function getDesktopManagedConfig(source?: DesktopBootGlobalSource): Record<string, unknown> {
  const { host } = resolveBootHost(source);
  return asPlainRecord(host.desktopManagedConfig);
}

export function getDesktopDeviceClass(source?: DesktopBootGlobalSource): DesktopDeviceClass {
  const { host, nav } = resolveBootHost(source);
  const explicit = normalizeDeviceClass(host.desktopDeviceClass);
  if (explicit !== null) return explicit;
  const fromPlatform = detectDeviceClassFromPlatform(host.process?.platform);
  if (fromPlatform !== null) return fromPlatform;
  const fromUserAgent = detectDeviceClassFromUserAgent(nav?.userAgent);
  if (fromUserAgent !== null) return fromUserAgent;
  return "unknown";
}

export function getDesktopPreferredLanguages(source?: DesktopBootGlobalSource): string[] {
  const { host, nav } = resolveBootHost(source);
  const fromGlobal = normalizeLanguageList(host.desktopPreferredLanguages);
  if (fromGlobal.length > 0) return fromGlobal;
  const fromNavLanguages = normalizeLanguageList(nav?.languages);
  if (fromNavLanguages.length > 0) return fromNavLanguages;
  if (typeof nav?.language === "string" && nav.language.trim().length > 0) {
    return [nav.language.trim()];
  }
  return [];
}

export function getDesktopBootSnapshot(source?: DesktopBootGlobalSource): DesktopBootSnapshot {
  const { host } = resolveBootHost(source);
  const rawFeatures = host.desktopBootFeatures !== undefined
    ? host.desktopBootFeatures
    : host.desktopFeatures;
  return {
    features: asPlainRecord(rawFeatures),
    managedConfig: getDesktopManagedConfig(source),
    enterpriseConfig: asPlainRecord(host.desktopEnterpriseConfig),
    telemetryConfig: asPlainRecord(host.desktopTelemetryConfig),
    deviceClass: getDesktopDeviceClass(source),
    preferredLanguages: getDesktopPreferredLanguages(source),
  };
}
