import {
  KNOWN_NUMBER_KEYS,
  KNOWN_STRING_KEYS,
  KNOWN_STRING_LIST_KEYS,
  SENSITIVE_BAG_KEYS,
  SETUP_CATEGORY_MAP,
  SETUP_FIELDS,
  SETUP_FIELD_MAP,
  type InferenceProviderId,
  type OrgPluginToolPermission,
  type SetupBag,
  type SetupBannerConfig,
  type SetupBootstrapOidc,
  type SetupCategoryId,
  type SetupFieldDescriptor,
  type SetupInferenceModel,
  type SetupMcpServerConfig,
  type SetupOrgPluginPolicyEntry,
  type SetupOrgPluginServerPolicy,
  type SetupOrgPluginSettings,
  type SetupOrgPluginSettingsMap,
  type SetupOrgPluginToolRule,
} from "./setup3pFields";

export * from "./setup3pFields";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SENSITIVE_HEADER_RE = /^(authorization|x-api-key|api-key|proxy-authorization|cookie|x-auth-token)$/i;
const POSITIVE_NUMERIC_KEYS = [
  "inferenceCredentialHelperTtlSec",
  "autoUpdaterEnforcementHours",
  "inferenceMaxTokensPerWindow",
  "inferenceTokenWindowHours",
  "chatSessionRetentionDays",
  "codeSessionRetentionDays",
  "coworkSessionRetentionDays",
] as const;

export type SetupFieldIssue = {
  key: string;
  label: string;
  category: SetupCategoryId;
  message: string;
  kind: "missing" | "invalid";
};

export type SetupValidationResult = {
  errors: Record<string, string>;
  missingRequired: SetupFieldIssue[];
  invalidFields: SetupFieldIssue[];
  isValid: boolean;
};

export type FirewallHostGroup = {
  fieldKey: string;
  label: string;
  labelZh: string;
  hosts: string[];
  unrestricted?: boolean;
};

export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function strVal(bag: SetupBag, key: string): string {
  const v = bag[key];
  return typeof v === "string" ? v.trim() : "";
}

function safeStringRecord(value: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    const cleanKey = k.trim();
    const cleanVal = typeof v === "string" ? v.trim() : "";
    if (!cleanKey || !cleanVal || isForbiddenKey(cleanKey)) continue;
    out[cleanKey] = cleanVal;
  }
  return out;
}

export function sanitizeImportedValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeImportedValue(item));
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (!isForbiddenKey(k)) clean[k] = sanitizeImportedValue(v);
    }
    return clean;
  }
  return value;
}

const VALID_TOOL_PERMISSIONS = new Set<OrgPluginToolPermission>(["allow", "ask", "block"]);

export function parseBootstrapOidcRecord(raw: unknown): Record<string, unknown> | null {
  if (isPlainObject(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw.trim());
      if (isPlainObject(parsed)) return parsed;
    } catch {
      return null;
    }
  }
  return null;
}

export function getBootstrapOidc(bag: SetupBag): { issuer: string; clientId: string; scopes: string; audience: string } {
  const raw = parseBootstrapOidcRecord(bag.bootstrapOidc);
  if (!raw) return { issuer: "", clientId: "", scopes: "", audience: "" };
  const scopes = Array.isArray(raw.scopes)
    ? raw.scopes.filter((s): s is string => typeof s === "string").join(" ")
    : typeof raw.scopes === "string" ? raw.scopes : "";
  return {
    issuer: typeof raw.issuer === "string" ? raw.issuer : "",
    clientId: typeof raw.clientId === "string" ? raw.clientId : "",
    scopes,
    audience: typeof raw.audience === "string" ? raw.audience : "",
  };
}

export function formatKeyValueRecord(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (isPlainObject(raw)) {
    return Object.entries(raw)
      .filter((entry): entry is [string, string] => !isForbiddenKey(entry[0]) && typeof entry[1] === "string")
      .map(([k, v]) => `${k}=${v}`)
      .join(",");
  }
  return "";
}

export function getBannerText(raw: SetupBag["banner"]): string {
  if (typeof raw === "string") return raw;
  if (isPlainObject(raw) && typeof raw.text === "string") return raw.text;
  return "";
}

export function updateBannerValue(current: SetupBag["banner"], nextText: string): SetupBag["banner"] {
  if (!nextText.trim()) return undefined;
  if (isPlainObject(current)) {
    const base = sanitizeImportedValue(current) as SetupBannerConfig;
    return {
      ...base,
      enabled: typeof base.enabled === "boolean" ? base.enabled : true,
      text: nextText,
    };
  }
  return { enabled: true, text: nextText };
}

function normalizeBannerValue(value: unknown): string | SetupBannerConfig | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  }
  if (!isPlainObject(value)) return undefined;
  const cleaned: SetupBannerConfig = {};
  for (const [k, v] of Object.entries(value)) {
    if (isForbiddenKey(k) || v === undefined) continue;
    if (k === "text") {
      if (typeof v === "string" && v.trim()) cleaned.text = v.trim();
      continue;
    }
    if (k === "enabled") {
      if (typeof v === "boolean") cleaned.enabled = v;
      continue;
    }
    if (k === "backgroundColor" || k === "textColor") {
      if (typeof v === "string" && v.trim()) cleaned[k] = v.trim();
      continue;
    }
    cleaned[k] = sanitizeImportedValue(v);
  }
  const hasExtraKeys = Object.keys(cleaned).some((k) => k !== "enabled" && k !== "text");
  if ((typeof cleaned.text === "string" && cleaned.text.length > 0) || cleaned.enabled === false || hasExtraKeys) {
    return cleaned;
  }
  return undefined;
}

export function readOrgPluginPolicies(raw: unknown): SetupOrgPluginPolicyEntry[] {
  const byServer = new Map<string, Map<string, OrgPluginToolPermission>>();

  const ensureServer = (serverName: string) => {
    let tools = byServer.get(serverName);
    if (!tools) {
      tools = new Map<string, OrgPluginToolPermission>();
      byServer.set(serverName, tools);
    }
    return tools;
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!isPlainObject(item) || typeof item.serverName !== "string") continue;
      const serverName = item.serverName.trim();
      if (!serverName || isForbiddenKey(serverName)) continue;
      const toolsMap = ensureServer(serverName);
      if (Array.isArray(item.tools)) {
        for (const tool of item.tools) {
          if (!isPlainObject(tool) || typeof tool.toolName !== "string") continue;
          const toolName = tool.toolName.trim();
          const perm = tool.permission;
          if (!toolName || typeof perm !== "string" || !VALID_TOOL_PERMISSIONS.has(perm as OrgPluginToolPermission)) {
            continue;
          }
          toolsMap.set(toolName, perm as OrgPluginToolPermission);
        }
      }
    }
  } else if (isPlainObject(raw)) {
    for (const [server, policy] of Object.entries(raw)) {
      const serverName = server.trim();
      if (!serverName || isForbiddenKey(serverName) || !isPlainObject(policy)) continue;
      const toolsMap = ensureServer(serverName);
      if (Array.isArray(policy.allowedTools)) {
        for (const tool of policy.allowedTools) {
          const toolName = typeof tool === "string" ? tool.trim() : "";
          if (toolName) toolsMap.set(toolName, "allow");
        }
      }
      if (Array.isArray(policy.blockedTools)) {
        for (const tool of policy.blockedTools) {
          const toolName = typeof tool === "string" ? tool.trim() : "";
          if (toolName) toolsMap.set(toolName, "block");
        }
      }
    }
  }

  return [...byServer.entries()].map(([serverName, toolsMap]) => ({
    serverName,
    tools: [...toolsMap.entries()].map(([toolName, permission]): SetupOrgPluginToolRule => ({
      toolName,
      permission,
    })),
  }));
}

export function writeOrgPluginPolicies(
  policies: SetupOrgPluginPolicyEntry[],
  preferArray = true,
): SetupOrgPluginSettings | undefined {
  const normalized = readOrgPluginPolicies(policies);
  if (normalized.length === 0) return undefined;
  if (preferArray) return normalized;

  const map: SetupOrgPluginSettingsMap = {};
  for (const entry of normalized) {
    const allowedTools = entry.tools.filter((t) => t.permission === "allow").map((t) => t.toolName);
    const blockedTools = entry.tools.filter((t) => t.permission === "block").map((t) => t.toolName);
    const policy: SetupOrgPluginServerPolicy = {};
    if (allowedTools.length > 0) policy.allowedTools = allowedTools;
    if (blockedTools.length > 0) policy.blockedTools = blockedTools;
    map[entry.serverName] = policy;
  }
  return map;
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const { protocol } = new URL(raw.trim());
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

export function isValidProxyUrl(raw: string): boolean {
  try {
    const { protocol } = new URL(raw.trim());
    return protocol === "http:" || protocol === "https:" || protocol === "socks5:" || protocol === "socks5h:";
  } catch {
    return false;
  }
}

function normalizeBootstrapOidc(rawValue: unknown): SetupBootstrapOidc | undefined {
  const value = parseBootstrapOidcRecord(rawValue);
  if (!value) return undefined;
  const out: SetupBootstrapOidc = {};
  if (typeof value.issuer === "string" && value.issuer.trim()) out.issuer = value.issuer.trim();
  if (typeof value.clientId === "string" && value.clientId.trim()) out.clientId = value.clientId.trim();
  if (Array.isArray(value.scopes)) {
    const cleaned = value.scopes.map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean);
    if (cleaned.length > 0) out.scopes = cleaned;
  } else if (typeof value.scopes === "string" && value.scopes.trim()) {
    out.scopes = value.scopes.trim();
  }
  if (typeof value.audience === "string" && value.audience.trim()) out.audience = value.audience.trim();
  for (const [k, v] of Object.entries(value)) {
    if (isForbiddenKey(k) || k === "issuer" || k === "clientId" || k === "scopes" || k === "audience" || v === undefined) {
      continue;
    }
    (out as Record<string, unknown>)[k] = sanitizeImportedValue(v);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeBagForWrite(raw: SetupBag): SetupBag {
  const out: SetupBag = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || isForbiddenKey(key)) continue;
    if (KNOWN_STRING_KEYS.has(key)) {
      if (typeof value === "string" && value.trim()) out[key] = value.trim();
      continue;
    }
    if (KNOWN_NUMBER_KEYS.has(key)) {
      const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value.trim()) : NaN;
      if (Number.isFinite(n)) out[key] = n;
      continue;
    }
    if (KNOWN_STRING_LIST_KEYS.has(key)) {
      if (Array.isArray(value)) {
        const cleaned = value.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean);
        if (cleaned.length > 0) out[key] = cleaned;
      }
      continue;
    }
    if (key === "otlpHeaders") {
      if (typeof value === "string" && value.trim()) out.otlpHeaders = value.trim();
      else if (isPlainObject(value)) {
        const cleaned = safeStringRecord(value);
        if (Object.keys(cleaned).length > 0) out.otlpHeaders = cleaned;
      }
      continue;
    }
    if (key === "otlpResourceAttributes") {
      if (typeof value === "string" && value.trim()) out.otlpResourceAttributes = value.trim();
      else if (isPlainObject(value)) {
        const cleaned = safeStringRecord(value);
        if (Object.keys(cleaned).length > 0) out.otlpResourceAttributes = cleaned;
      }
      continue;
    }
    if (key === "banner") {
      const normalizedBanner = normalizeBannerValue(value);
      if (normalizedBanner !== undefined) out.banner = normalizedBanner;
      continue;
    }
    if (key === "bootstrapOidc") {
      const oidc = normalizeBootstrapOidc(value);
      if (oidc) out.bootstrapOidc = oidc;
      continue;
    }
    if (key === "inferenceModels" && Array.isArray(value)) {
      const models: SetupInferenceModel[] = [];
      for (const row of value) {
        if (!isPlainObject(row) || typeof row.name !== "string" || !row.name.trim()) continue;
        const entry: SetupInferenceModel = { name: row.name.trim() };
        if (typeof row.supports1m === "boolean") entry.supports1m = row.supports1m;
        models.push(entry);
      }
      if (models.length > 0) out.inferenceModels = models;
      continue;
    }
    if (key === "inferenceGatewayHeaders" && isPlainObject(value)) {
      const headers = safeStringRecord(value);
      if (Object.keys(headers).length > 0) out.inferenceGatewayHeaders = headers;
      continue;
    }
    if (key === "orgPluginSettings") {
      if (Array.isArray(value)) {
        const normalized = readOrgPluginPolicies(value);
        if (normalized.length > 0) out.orgPluginSettings = normalized;
      } else if (isPlainObject(value)) {
        const cleaned: SetupOrgPluginSettingsMap = {};
        for (const [server, policy] of Object.entries(value)) {
          const name = server.trim();
          if (!name || isForbiddenKey(name) || !isPlainObject(policy)) continue;
          const next: SetupOrgPluginServerPolicy = {};
          if (typeof policy.enabled === "boolean") next.enabled = policy.enabled;
          if (Array.isArray(policy.allowedTools)) {
            const tools = policy.allowedTools.map((t) => String(t).trim()).filter(Boolean);
            if (tools.length > 0) next.allowedTools = tools;
          }
          if (Array.isArray(policy.blockedTools)) {
            const tools = policy.blockedTools.map((t) => String(t).trim()).filter(Boolean);
            if (tools.length > 0) next.blockedTools = tools;
          }
          cleaned[name] = next;
        }
        if (Object.keys(cleaned).length > 0) out.orgPluginSettings = cleaned;
      }
      continue;
    }
    if (key === "managedMcpServers" && Array.isArray(value)) {
      const cleaned: SetupMcpServerConfig[] = [];
      for (const item of value) {
        if (!isPlainObject(item) || typeof item.name !== "string" || !item.name.trim()) continue;
        const safe = sanitizeImportedValue(item) as SetupMcpServerConfig;
        safe.name = item.name.trim();
        if (typeof safe.url === "string") safe.url = safe.url.trim();
        cleaned.push(safe);
      }
      if (cleaned.length > 0) out.managedMcpServers = cleaned;
      continue;
    }
    out[key] = sanitizeImportedValue(value);
  }
  return out;
}

export function validateSetupBag(bag: SetupBag): SetupValidationResult {
  const errors: Record<string, string> = {};
  const missingRequired: SetupFieldIssue[] = [];
  const invalidFields: SetupFieldIssue[] = [];

  const addIssue = (kind: "missing" | "invalid", key: string, message: string) => {
    const field = SETUP_FIELD_MAP[key];
    const issue: SetupFieldIssue = {
      key,
      label: field?.label ?? key,
      category: field?.category ?? "connection",
      message,
      kind,
    };
    if (kind === "missing") {
      missingRequired.push(issue);
      if (!errors[key]) errors[key] = message;
    } else {
      invalidFields.push(issue);
      errors[key] = message;
    }
  };
  const checkHttp = (key: string, msg = "Enter a valid http:// or https:// URL.") => {
    const v = strVal(bag, key);
    if (v && !isValidHttpUrl(v)) addIssue("invalid", key, msg);
  };

  const provider = strVal(bag, "inferenceProvider");
  const bootstrapActive = strVal(bag, "bootstrapUrl").length > 0 && bag.bootstrapEnabled !== false;
  if (!provider && !bootstrapActive) {
    addIssue("missing", "inferenceProvider", "Select an inference provider or configure a bootstrap URL.");
  }

  if (provider === "gateway") {
    const baseUrl = strVal(bag, "inferenceGatewayBaseUrl");
    if (!baseUrl) addIssue("missing", "inferenceGatewayBaseUrl", "Gateway Base URL is required.");
    else if (!isValidHttpUrl(baseUrl)) addIssue("invalid", "inferenceGatewayBaseUrl", "Enter a valid http:// or https:// URL.");
  } else if (provider === "bedrock") {
    if (!strVal(bag, "inferenceBedrockRegion")) addIssue("missing", "inferenceBedrockRegion", "AWS Region is required for Amazon Bedrock.");
    checkHttp("inferenceBedrockBaseUrl");
    const ssoFields = ["inferenceBedrockSsoStartUrl", "inferenceBedrockSsoRegion", "inferenceBedrockSsoAccountId", "inferenceBedrockSsoRoleName"] as const;
    const filled = ssoFields.filter((k) => strVal(bag, k).length > 0);
    if (filled.length > 0 && filled.length < ssoFields.length) {
      for (const k of ssoFields) {
        if (!strVal(bag, k)) addIssue("missing", k, "All four AWS SSO fields are required together.");
      }
    }
    checkHttp("inferenceBedrockSsoStartUrl");
  } else if (provider === "mantle") {
    if (!strVal(bag, "inferenceBedrockRegion") && !strVal(bag, "inferenceBedrockBaseUrl")) {
      addIssue("missing", "inferenceBedrockRegion", "AWS Region is required for Amazon Bedrock Mantle.");
    }
    checkHttp("inferenceBedrockBaseUrl");
  } else if (provider === "vertex") {
    if (!strVal(bag, "inferenceVertexProjectId")) addIssue("missing", "inferenceVertexProjectId", "GCP Project ID is required for Google Vertex AI.");
    if (!strVal(bag, "inferenceVertexRegion")) addIssue("missing", "inferenceVertexRegion", "Vertex AI Region is required.");
    checkHttp("inferenceVertexBaseUrl");
    const clientId = strVal(bag, "inferenceVertexOAuthClientId");
    const clientSecret = strVal(bag, "inferenceVertexOAuthClientSecret");
    if (clientId && !clientSecret) addIssue("missing", "inferenceVertexOAuthClientSecret", "Client secret is required when Client ID is set.");
    else if (!clientId && clientSecret) addIssue("missing", "inferenceVertexOAuthClientId", "Client ID is required when Client secret is set.");
  } else if (provider === "foundry") {
    if (!strVal(bag, "inferenceFoundryResource") && !strVal(bag, "inferenceFoundryBaseUrl")) {
      addIssue("missing", "inferenceFoundryResource", "Foundry Resource Name is required.");
    }
    checkHttp("inferenceFoundryBaseUrl");
  }

  for (const proxyKey of ["inferenceHttpProxy", "inferenceHttpsProxy"] as const) {
    const v = strVal(bag, proxyKey);
    if (v && !isValidProxyUrl(v)) addIssue("invalid", proxyKey, "Enter a valid proxy URL (e.g. http://127.0.0.1:7890).");
  }
  checkHttp("otlpEndpoint", "Enter a valid http:// or https:// OTLP endpoint URL.");
  checkHttp("bootstrapUrl", "Enter a valid http:// or https:// bootstrap URL.");
  const oidcIssuer = getBootstrapOidc(bag).issuer.trim();
  if (oidcIssuer && !isValidHttpUrl(oidcIssuer)) addIssue("invalid", "bootstrapOidc.issuer", "Enter a valid OIDC issuer URL.");

  for (const numKey of POSITIVE_NUMERIC_KEYS) {
    const v = bag[numKey];
    if (v !== undefined && v !== "") {
      const n = typeof v === "number" ? v : Number(v);
      if (!Number.isFinite(n) || n <= 0) addIssue("invalid", numKey, "Enter a positive number.");
    }
  }

  return { errors, missingRequired, invalidFields, isValid: invalidFields.length === 0 && missingRequired.length === 0 };
}

export function hasSensitiveValues(bag: SetupBag): boolean {
  for (const key of SENSITIVE_BAG_KEYS) {
    const val = bag[key];
    if (typeof val === "string" && val.trim().length > 0) return true;
    if (key === "otlpHeaders" && isPlainObject(val) && Object.keys(val).length > 0) return true;
  }
  if (isPlainObject(bag.inferenceGatewayHeaders)) {
    for (const [k, v] of Object.entries(bag.inferenceGatewayHeaders)) {
      if (SENSITIVE_HEADER_RE.test(k) && typeof v === "string" && v.trim().length > 0) return true;
    }
  }
  return false;
}

function redactHeaderRecord(record: Record<string, unknown>): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [hk, hv] of Object.entries(record)) {
    if (isForbiddenKey(hk) || typeof hv !== "string") continue;
    next[hk] = SENSITIVE_HEADER_RE.test(hk) && hv.trim().length > 0 ? "[REDACTED]" : hv;
  }
  return next;
}

export function redactSensitiveBag(bag: SetupBag): SetupBag {
  const out: SetupBag = {};
  for (const [key, value] of Object.entries(bag)) {
    if (isForbiddenKey(key)) continue;
    if (key === "otlpHeaders") {
      if (typeof value === "string" && value.trim()) out[key] = "[REDACTED]";
      else if (isPlainObject(value)) out[key] = redactHeaderRecord(value);
      continue;
    }
    if (SENSITIVE_BAG_KEYS.has(key) && typeof value === "string" && value.trim()) {
      out[key] = "[REDACTED]";
      continue;
    }
    if (key === "inferenceGatewayHeaders" && isPlainObject(value)) {
      out[key] = redactHeaderRecord(value);
      continue;
    }
    if (key === "managedMcpServers" && Array.isArray(value)) {
      out[key] = value.map((server) => {
        if (!isPlainObject(server)) return server;
        const copy = sanitizeImportedValue(server) as Record<string, unknown>;
        if (isPlainObject(server.headers)) copy.headers = redactHeaderRecord(server.headers);
        return copy;
      });
      continue;
    }
    out[key] = sanitizeImportedValue(value);
  }
  return out;
}

function hostEntryFromUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (!parsed.hostname) return null;
    const isDefaultPort =
      !parsed.port ||
      (parsed.protocol === "https:" && parsed.port === "443") ||
      (parsed.protocol === "http:" && parsed.port === "80");
    const hostPort = isDefaultPort ? parsed.hostname : `${parsed.hostname}:${parsed.port}`;
    return parsed.protocol === "http:" ? `http://${hostPort}` : hostPort;
  } catch {
    return null;
  }
}

function dedupe(items: string[]): string[] {
  return [...new Set(items.filter(Boolean))];
}

export function extractFirewallHostGroups(bag: SetupBag): FirewallHostGroup[] {
  const groups: FirewallHostGroup[] = [];
  const provider = strVal(bag, "inferenceProvider");
  const inferenceHosts: string[] = [];
  const pushHost = (list: string[], raw: string) => {
    const h = hostEntryFromUrl(raw);
    if (h) list.push(h);
  };

  if (provider === "gateway") {
    pushHost(inferenceHosts, strVal(bag, "inferenceGatewayBaseUrl"));
  } else if (provider === "bedrock") {
    const custom = hostEntryFromUrl(strVal(bag, "inferenceBedrockBaseUrl"));
    const region = strVal(bag, "inferenceBedrockRegion");
    if (custom) inferenceHosts.push(custom);
    else if (region) inferenceHosts.push(`bedrock-runtime.${region}.amazonaws.com`, `bedrock.${region}.amazonaws.com`);
    pushHost(inferenceHosts, strVal(bag, "inferenceBedrockSsoStartUrl"));
    const ssoRegion = strVal(bag, "inferenceBedrockSsoRegion");
    if (ssoRegion) inferenceHosts.push(`oidc.${ssoRegion}.amazonaws.com`);
  } else if (provider === "mantle") {
    const custom = hostEntryFromUrl(strVal(bag, "inferenceBedrockBaseUrl"));
    const region = strVal(bag, "inferenceBedrockRegion");
    if (custom) inferenceHosts.push(custom);
    else if (region) inferenceHosts.push(`bedrock-mantle.${region}.api.aws`);
  } else if (provider === "vertex") {
    const custom = hostEntryFromUrl(strVal(bag, "inferenceVertexBaseUrl"));
    const region = strVal(bag, "inferenceVertexRegion");
    if (custom) inferenceHosts.push(custom);
    else if (region) inferenceHosts.push(region === "global" ? "aiplatform.googleapis.com" : `${region}-aiplatform.googleapis.com`);
    inferenceHosts.push("oauth2.googleapis.com");
  } else if (provider === "foundry") {
    const custom = hostEntryFromUrl(strVal(bag, "inferenceFoundryBaseUrl"));
    const resource = strVal(bag, "inferenceFoundryResource");
    if (custom) inferenceHosts.push(custom);
    else if (resource) inferenceHosts.push(hostEntryFromUrl(resource) ?? `${resource}.services.ai.azure.com`);
  }
  if (inferenceHosts.length > 0) groups.push({ fieldKey: "inferenceProvider", label: "Inference", labelZh: "推理端点", hosts: dedupe(inferenceHosts) });

  const proxyHosts = (["inferenceHttpProxy", "inferenceHttpsProxy"] as const)
    .map((key) => hostEntryFromUrl(strVal(bag, key)))
    .filter((h): h is string => Boolean(h));
  if (proxyHosts.length > 0) groups.push({ fieldKey: "inferenceHttpProxy", label: "Network proxy", labelZh: "网络代理", hosts: dedupe(proxyHosts) });

  const bootstrapHosts: string[] = [];
  if (bag.bootstrapEnabled !== false) {
    pushHost(bootstrapHosts, strVal(bag, "bootstrapUrl"));
    pushHost(bootstrapHosts, getBootstrapOidc(bag).issuer);
  }
  if (bootstrapHosts.length > 0) groups.push({ fieldKey: "bootstrapUrl", label: "Remote configuration", labelZh: "远程配置", hosts: dedupe(bootstrapHosts) });

  const otlpHost = hostEntryFromUrl(strVal(bag, "otlpEndpoint"));
  if (otlpHost) groups.push({ fieldKey: "otlpEndpoint", label: "Telemetry (OTLP)", labelZh: "遥测 (OTLP)", hosts: [otlpHost] });

  if (Array.isArray(bag.managedMcpServers)) {
    const mcpHosts = bag.managedMcpServers.map((s) => (typeof s?.url === "string" ? hostEntryFromUrl(s.url) : null)).filter((h): h is string => Boolean(h));
    if (mcpHosts.length > 0) groups.push({ fieldKey: "managedMcpServers", label: "Connectors (MCP)", labelZh: "连接器 (MCP)", hosts: dedupe(mcpHosts) });
  }

  if (Array.isArray(bag.coworkEgressAllowedHosts) && bag.coworkEgressAllowedHosts.length > 0) {
    const unrestricted = bag.coworkEgressAllowedHosts.includes("*");
    const explicit = bag.coworkEgressAllowedHosts.map((h) => (typeof h === "string" ? h.trim() : "")).filter((h) => h.length > 0 && h !== "*");
    groups.push({
      fieldKey: "coworkEgressAllowedHosts",
      label: "Cowork egress allowlist",
      labelZh: "Cowork 出站白名单",
      unrestricted,
      hosts: unrestricted && explicit.length === 0 ? ["registry.npmjs.org", "pypi.org", "github.com"] : dedupe(explicit),
    });
  }
  return groups;
}

export function formatFirewallAllowlistTxt(groups: FirewallHostGroup[]): string {
  return `${groups.flatMap((g) => [`# ${g.label}`, ...g.hosts, ""]).join("\n").trimEnd()}\n`;
}

export function filterFieldsByQuery(query: string, bag?: SetupBag): SetupFieldDescriptor[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];
  const activeProvider = bag && typeof bag.inferenceProvider === "string" ? bag.inferenceProvider : undefined;
  return SETUP_FIELDS.filter((field) => {
    if (field.providers && activeProvider && !field.providers.includes(activeProvider as InferenceProviderId)) {
      const exactHit =
        field.key.toLowerCase().includes(normalized) ||
        field.label.toLowerCase().includes(normalized) ||
        field.labelZh.toLowerCase().includes(normalized);
      if (!exactHit) return false;
    }
    const cat = SETUP_CATEGORY_MAP[field.category];
    const haystack = [field.key, field.label, field.labelZh, field.description ?? "", field.descriptionZh ?? "", cat.title, cat.titleZh, ...(field.keywords ?? [])]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalized);
  });
}

export function providerNoteFromBag(bag: SetupBag): string | undefined {
  const p = strVal(bag, "inferenceProvider");
  if (p === "gateway") return strVal(bag, "inferenceGatewayBaseUrl") || undefined;
  if (p === "bedrock" || p === "mantle") return strVal(bag, "inferenceBedrockRegion") || strVal(bag, "inferenceBedrockBaseUrl") || undefined;
  if (p === "vertex") return strVal(bag, "inferenceVertexRegion") || undefined;
  if (p === "foundry") return strVal(bag, "inferenceFoundryResource") || strVal(bag, "inferenceFoundryBaseUrl") || undefined;
  return undefined;
}
