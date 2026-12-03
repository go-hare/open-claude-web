export type SetupCategoryId =
  | "connection"
  | "connectors"
  | "plugins"
  | "sandbox"
  | "egress"
  | "limits"
  | "telemetry"
  | "appearance"
  | "source";

export type InferenceProviderId =
  | "gateway"
  | "bedrock"
  | "vertex"
  | "foundry"
  | "mantle";

export type SetupInferenceModel = {
  name: string;
  supports1m?: boolean;
};

export type SetupMcpServerConfig = {
  name: string;
  transport?: "http" | "sse" | "stdio";
  url?: string;
  command?: string;
  args?: string[];
  headers?: Record<string, string>;
  env?: Record<string, string>;
};

export type OrgPluginToolPermission = "allow" | "ask" | "block";

export type SetupOrgPluginToolRule = {
  toolName: string;
  permission: OrgPluginToolPermission;
};

export type SetupOrgPluginPolicyEntry = {
  serverName: string;
  tools: SetupOrgPluginToolRule[];
};

export type SetupOrgPluginServerPolicy = {
  enabled?: boolean;
  allowedTools?: string[];
  blockedTools?: string[];
};

export type SetupOrgPluginSettingsMap = Record<string, SetupOrgPluginServerPolicy>;

export type SetupOrgPluginSettings =
  | SetupOrgPluginPolicyEntry[]
  | SetupOrgPluginSettingsMap;

export type SetupBannerConfig = {
  enabled?: boolean;
  text?: string;
  backgroundColor?: string;
  textColor?: string;
  [key: string]: unknown;
};

export type SetupBootstrapOidc = {
  issuer?: string;
  clientId?: string;
  scopes?: string | string[];
  audience?: string;
};

export type SetupBag = {
  inferenceProvider?: InferenceProviderId | string;

  // Gateway
  inferenceGatewayBaseUrl?: string;
  inferenceGatewayApiKey?: string;
  inferenceGatewayAuthScheme?: "bearer" | "x-api-key" | string;
  inferenceGatewayHeaders?: Record<string, string>;

  // Credential helper
  inferenceCredentialHelper?: string;
  inferenceCredentialHelperTtlSec?: number;

  // Amazon Bedrock & Bedrock Mantle (official 2.31226.1 shared Bedrock keys)
  inferenceBedrockRegion?: string;
  inferenceBedrockBearerToken?: string;
  inferenceBedrockBaseUrl?: string;
  inferenceBedrockProfile?: string;
  inferenceBedrockAwsDir?: string;
  inferenceBedrockSsoStartUrl?: string;
  inferenceBedrockSsoRegion?: string;
  inferenceBedrockSsoAccountId?: string;
  inferenceBedrockSsoRoleName?: string;
  inferenceBedrockServiceTier?: string;

  // Google Vertex AI
  inferenceVertexProjectId?: string;
  inferenceVertexRegion?: string;
  inferenceVertexCredentialsFile?: string;
  inferenceVertexBaseUrl?: string;
  inferenceVertexOAuthClientId?: string;
  inferenceVertexOAuthClientSecret?: string;
  inferenceVertexOAuthScopes?: string;

  // Microsoft Foundry
  inferenceFoundryResource?: string;
  inferenceFoundryApiKey?: string;
  inferenceFoundryBaseUrl?: string;

  // Models & Network Proxy
  inferenceModels?: SetupInferenceModel[];
  inferenceHttpProxy?: string;
  inferenceHttpsProxy?: string;
  inferenceNoProxy?: string;

  // Connectors
  managedMcpServers?: SetupMcpServerConfig[];

  // Plugins
  orgPluginSettings?: SetupOrgPluginSettings;

  // Sandbox & Workspace (official 2.31226.1 capability booleans default to true)
  requireCoworkFullVmSandbox?: boolean;
  allowedWorkspaceFolders?: string[];
  builtinBrowserEnabled?: boolean;
  isClaudeCodeForDesktopEnabled?: boolean;
  coworkTabEnabled?: boolean;

  // Firewall & Network
  coworkEgressAllowedHosts?: string[];

  // Limits & Updates (official 2.31226.1 keys)
  disableAutoUpdates?: boolean;
  autoUpdaterEnforcementHours?: number;
  inferenceMaxTokensPerWindow?: number;
  inferenceTokenWindowHours?: number;
  chatSessionRetentionDays?: number;
  codeSessionRetentionDays?: number;
  coworkSessionRetentionDays?: number;

  // Telemetry & Privacy (official 2.31226.1 + OTLP keys)
  disableNonessentialTelemetry?: boolean;
  disableEssentialTelemetry?: boolean;
  disableNonessentialServices?: boolean;
  deploymentOrganizationUuid?: string;
  otlpEndpoint?: string;
  otlpProtocol?: "http/protobuf" | "grpc" | "http/json" | string;
  otlpHeaders?: string | Record<string, string>;
  otlpResourceAttributes?: string | Record<string, string>;

  // Appearance (official 2.31226.1 keys)
  disableDeploymentModeChooser?: boolean;
  deploymentDisplayName?: string;
  deploymentDisplaySubtitle?: string;
  banner?: string | SetupBannerConfig;

  // Remote Configuration (Bootstrap — nested official bootstrapOidc object)
  bootstrapUrl?: string;
  bootstrapEnabled?: boolean;
  bootstrapOidc?: SetupBootstrapOidc | string;

  // Preserve any additional / unknown enterprise bag keys across round-trips
  [key: string]: unknown;
};

export type SetupCategoryMeta = {
  id: SetupCategoryId;
  title: string;
  titleZh: string;
  description?: string;
  descriptionZh?: string;
  descriptionWhenConfigured?: string;
  descriptionWhenConfiguredZh?: string;
  banner?: string;
  bannerZh?: string;
  mountPath?: { mac: string; win: string };
  derived?: boolean;
};

export const SETUP_CATEGORIES: readonly SetupCategoryMeta[] = [
  {
    id: "connection",
    title: "Connection",
    titleZh: "连接",
    description: "Choose where Claude Desktop sends inference requests.",
    descriptionZh: "选择 Claude Desktop 发送推理请求的目标服务。",
  },
  {
    id: "connectors",
    title: "Connectors",
    titleZh: "连接器",
    description: "Manage organization MCP servers available across sessions.",
    descriptionZh: "管理会话可用的组织级 MCP 服务器。",
  },
  {
    id: "plugins",
    title: "Plugins",
    titleZh: "插件",
    mountPath: {
      mac: "/Library/Application Support/Claude/org-plugins",
      win: "%ProgramFiles%\\Claude\\org-plugins",
    },
  },
  {
    id: "sandbox",
    title: "Sandbox & Workspace",
    titleZh: "沙盒与工作区",
    description: "Control workspace folder access, Cowork VM isolation, and desktop capabilities.",
    descriptionZh: "控制工作区目录访问、Cowork 虚拟机隔离与桌面端能力。",
  },
  {
    id: "egress",
    title: "Firewall & Network",
    titleZh: "防火墙与网络",
    description:
      "Hosts your network firewall must allow, derived from your current settings. Traffic is HTTPS on port 443 unless an entry shows a port or starts with http://.",
    descriptionZh:
      "根据当前配置推导出的防火墙放行域名列表。除显式指定端口或 http:// 外，默认走 HTTPS 443 端口。",
    derived: true,
  },
  {
    id: "limits",
    title: "Limits & Updates",
    titleZh: "限额与更新",
    description: "Configure token windows, session retention, and automatic update enforcement.",
    descriptionZh: "配置 Token 窗口限额、会话留存周期与自动更新策略。",
  },
  {
    id: "telemetry",
    title: "Telemetry & Privacy",
    titleZh: "遥测与隐私",
    banner:
      "Prompts, completions, and your data are never sent to Anthropic. Telemetry covers crash and usage signals only.",
    bannerZh:
      "提示词、补全内容与您的数据绝不会发送至 Anthropic。遥测仅包含崩溃与使用指标。",
  },
  {
    id: "appearance",
    title: "Appearance",
    titleZh: "外观",
    description: "Customize branding, banners, and deployment mode chooser behavior.",
    descriptionZh: "自定义品牌名称、横幅提示及部署模式选择器行为。",
  },
  {
    id: "source",
    title: "Remote Configuration",
    titleZh: "远程配置",
    description:
      "Point this configuration at a bootstrap URL to have your organization manage these settings remotely.",
    descriptionZh: "将此配置指向 Bootstrap URL，由组织远程集中管理这些设置。",
    descriptionWhenConfigured:
      "This configuration is fetched from a bootstrap URL at launch. Fields it provides are locked below.",
    descriptionWhenConfiguredZh: "此配置在启动时从 Bootstrap URL 拉取，远程提供的字段已锁定。",
  },
] as const;

export const SETUP_CATEGORY_MAP: Record<SetupCategoryId, SetupCategoryMeta> =
  Object.fromEntries(SETUP_CATEGORIES.map((c) => [c.id, c])) as Record<
    SetupCategoryId,
    SetupCategoryMeta
  >;

export type InferenceProviderOption = {
  id: InferenceProviderId;
  label: string;
  shortLabel: string;
  description: string;
  descriptionZh: string;
};

export const INFERENCE_PROVIDERS: readonly InferenceProviderOption[] = [
  {
    id: "gateway",
    label: "Anthropic-compatible Gateway",
    shortLabel: "Gateway",
    description: "Route through an internal proxy or Anthropic Messages API gateway.",
    descriptionZh: "通过内部代理或 Anthropic Messages API 兼容网关路由。",
  },
  {
    id: "bedrock",
    label: "Amazon Bedrock",
    shortLabel: "Bedrock",
    description: "Connect to Claude models hosted in your AWS account.",
    descriptionZh: "连接到您 AWS 账号中托管的 Claude 模型。",
  },
  {
    id: "vertex",
    label: "Google Vertex AI",
    shortLabel: "Vertex AI",
    description: "Connect to Claude models hosted in Google Cloud Vertex AI.",
    descriptionZh: "连接到 Google Cloud Vertex AI 托管的 Claude 模型。",
  },
  {
    id: "foundry",
    label: "Microsoft Foundry",
    shortLabel: "Foundry",
    description: "Connect to Claude models deployed on Azure AI Foundry.",
    descriptionZh: "连接到 Azure AI Foundry 部署的 Claude 模型。",
  },
  {
    id: "mantle",
    label: "Amazon Bedrock Mantle",
    shortLabel: "Mantle",
    description: "Connect via Amazon Bedrock Mantle inference endpoints.",
    descriptionZh: "通过 Amazon Bedrock Mantle 推理端点连接。",
  },
] as const;

export const INFERENCE_PROVIDER_MAP: Record<InferenceProviderId, InferenceProviderOption> =
  Object.fromEntries(INFERENCE_PROVIDERS.map((p) => [p.id, p])) as Record<
    InferenceProviderId,
    InferenceProviderOption
  >;

export type SetupFieldKind =
  | "text"
  | "secret"
  | "url"
  | "number"
  | "boolean"
  | "select"
  | "filepath"
  | "folderList"
  | "stringList"
  | "headers"
  | "models"
  | "mcpServers"
  | "orgPlugins";

export type SetupFieldDescriptor = {
  key: string;
  category: SetupCategoryId;
  group: string;
  label: string;
  labelZh: string;
  description?: string;
  descriptionZh?: string;
  kind: SetupFieldKind;
  sensitive?: boolean;
  providers?: InferenceProviderId[];
  placeholder?: string;
  keywords?: string[];
};

export const SETUP_FIELDS: readonly SetupFieldDescriptor[] = [
  // Connection — Provider & Gateway
  { key: "inferenceProvider", category: "connection", group: "provider", label: "Inference provider", labelZh: "推理提供商", kind: "select", keywords: ["provider", "gateway", "bedrock", "vertex", "foundry", "mantle"] },
  { key: "inferenceGatewayBaseUrl", category: "connection", group: "credentials", label: "Gateway Base URL", labelZh: "网关 Base URL", kind: "url", providers: ["gateway"], placeholder: "https://gateway.example.com/anthropic", keywords: ["url", "endpoint", "gateway", "anthropic_base_url"] },
  { key: "inferenceGatewayApiKey", category: "connection", group: "credentials", label: "API key", labelZh: "API 密钥", kind: "secret", sensitive: true, providers: ["gateway"], placeholder: "sk-...", keywords: ["key", "token", "secret", "auth", "gateway"] },
  { key: "inferenceGatewayAuthScheme", category: "connection", group: "credentials", label: "Authentication header scheme", labelZh: "认证请求头方式", kind: "select", providers: ["gateway"], keywords: ["auth", "bearer", "x-api-key", "scheme"] },
  { key: "inferenceGatewayHeaders", category: "connection", group: "credentials", label: "Custom headers", labelZh: "自定义请求头", kind: "headers", providers: ["gateway"], keywords: ["headers", "custom", "gateway"] },

  // Connection — Amazon Bedrock & Mantle (shared official Bedrock keys)
  { key: "inferenceBedrockRegion", category: "connection", group: "credentials", label: "AWS Region", labelZh: "AWS 区域", kind: "text", providers: ["bedrock", "mantle"], placeholder: "us-east-1", keywords: ["aws", "region", "bedrock", "mantle"] },
  { key: "inferenceBedrockBaseUrl", category: "connection", group: "credentials", label: "Bedrock endpoint URL", labelZh: "Bedrock 端点 URL", kind: "url", providers: ["bedrock", "mantle"], placeholder: "https://bedrock-runtime.us-east-1.amazonaws.com", keywords: ["bedrock", "mantle", "endpoint", "vpc", "url"] },
  { key: "inferenceBedrockBearerToken", category: "connection", group: "credentials", label: "Bedrock API key / Bearer token", labelZh: "Bedrock API 密钥 / Bearer Token", kind: "secret", sensitive: true, providers: ["bedrock", "mantle"], keywords: ["bedrock", "mantle", "token", "bearer", "key"] },
  { key: "inferenceBedrockProfile", category: "connection", group: "credentials", label: "AWS Profile", labelZh: "AWS Profile", kind: "text", providers: ["bedrock"], placeholder: "default", keywords: ["aws", "profile", "bedrock"] },
  { key: "inferenceBedrockAwsDir", category: "connection", group: "credentials", label: "AWS config directory", labelZh: "AWS 配置目录", kind: "filepath", providers: ["bedrock"], placeholder: "~/.aws", keywords: ["aws", "dir", "credentials", "bedrock"] },
  { key: "inferenceBedrockSsoStartUrl", category: "connection", group: "credentials", label: "AWS SSO Start URL", labelZh: "AWS SSO 起始 URL", kind: "url", providers: ["bedrock"], placeholder: "https://my-org.awsapps.com/start", keywords: ["sso", "oidc", "bedrock", "aws"] },
  { key: "inferenceBedrockSsoRegion", category: "connection", group: "credentials", label: "AWS SSO Region", labelZh: "AWS SSO 区域", kind: "text", providers: ["bedrock"], placeholder: "us-east-1", keywords: ["sso", "region", "bedrock"] },
  { key: "inferenceBedrockSsoAccountId", category: "connection", group: "credentials", label: "AWS SSO Account ID", labelZh: "AWS SSO 账号 ID", kind: "text", providers: ["bedrock"], placeholder: "123456789012", keywords: ["sso", "account", "bedrock"] },
  { key: "inferenceBedrockSsoRoleName", category: "connection", group: "credentials", label: "AWS SSO Role Name", labelZh: "AWS SSO 角色名", kind: "text", providers: ["bedrock"], placeholder: "BedrockUser", keywords: ["sso", "role", "bedrock"] },
  { key: "inferenceBedrockServiceTier", category: "connection", group: "credentials", label: "Bedrock Service Tier", labelZh: "Bedrock 服务层级", kind: "text", providers: ["bedrock"], placeholder: "default", keywords: ["service", "tier", "bedrock"] },

  // Connection — Google Vertex AI
  { key: "inferenceVertexProjectId", category: "connection", group: "credentials", label: "GCP Project ID", labelZh: "GCP 项目 ID", kind: "text", providers: ["vertex"], placeholder: "my-gcp-project", keywords: ["gcp", "project", "vertex"] },
  { key: "inferenceVertexRegion", category: "connection", group: "credentials", label: "Vertex AI Region", labelZh: "Vertex AI 区域", kind: "text", providers: ["vertex"], placeholder: "us-east5", keywords: ["gcp", "region", "vertex"] },
  { key: "inferenceVertexCredentialsFile", category: "connection", group: "credentials", label: "Service Account Credentials File", labelZh: "服务账号凭据文件", kind: "filepath", providers: ["vertex"], placeholder: "/path/to/service-account.json", keywords: ["credentials", "json", "adc", "vertex"] },
  { key: "inferenceVertexBaseUrl", category: "connection", group: "credentials", label: "Vertex Base URL", labelZh: "Vertex Base URL", kind: "url", providers: ["vertex"], placeholder: "https://us-east5-aiplatform.googleapis.com", keywords: ["vertex", "endpoint", "url"] },
  { key: "inferenceVertexOAuthClientId", category: "connection", group: "credentials", label: "Vertex OAuth Client ID", labelZh: "Vertex OAuth 客户端 ID", kind: "text", providers: ["vertex"], keywords: ["oauth", "client", "vertex"] },
  { key: "inferenceVertexOAuthClientSecret", category: "connection", group: "credentials", label: "Vertex OAuth Client Secret", labelZh: "Vertex OAuth 客户端密钥", kind: "secret", sensitive: true, providers: ["vertex"], keywords: ["oauth", "secret", "vertex"] },
  { key: "inferenceVertexOAuthScopes", category: "connection", group: "credentials", label: "Vertex OAuth Scopes", labelZh: "Vertex OAuth Scopes", kind: "text", providers: ["vertex"], placeholder: "https://www.googleapis.com/auth/cloud-platform", keywords: ["oauth", "scopes", "vertex"] },

  // Connection — Microsoft Foundry
  { key: "inferenceFoundryResource", category: "connection", group: "credentials", label: "Foundry Resource Name", labelZh: "Foundry 资源名", kind: "text", providers: ["foundry"], placeholder: "my-foundry-resource", keywords: ["azure", "foundry", "resource"] },
  { key: "inferenceFoundryApiKey", category: "connection", group: "credentials", label: "Foundry API Key", labelZh: "Foundry API 密钥", kind: "secret", sensitive: true, providers: ["foundry"], keywords: ["azure", "foundry", "key", "secret"] },
  { key: "inferenceFoundryBaseUrl", category: "connection", group: "credentials", label: "Foundry Base URL", labelZh: "Foundry Base URL", kind: "url", providers: ["foundry"], placeholder: "https://my-foundry-resource.services.ai.azure.com", keywords: ["azure", "foundry", "url"] },

  // Connection — Shared Credential Helper, Models & Network Proxy
  { key: "inferenceCredentialHelper", category: "connection", group: "credentials", label: "Credential helper script", labelZh: "凭据辅助脚本", kind: "filepath", placeholder: "/usr/local/bin/claude-cred-helper", keywords: ["credential", "helper", "script", "token"] },
  { key: "inferenceCredentialHelperTtlSec", category: "connection", group: "credentials", label: "Credential cache TTL (seconds)", labelZh: "凭据缓存 TTL（秒）", kind: "number", placeholder: "3600", keywords: ["ttl", "cache", "helper", "seconds"] },
  { key: "inferenceModels", category: "connection", group: "models", label: "Models", labelZh: "模型列表", kind: "models", keywords: ["models", "claude", "1m", "context", "inferenceModels"] },
  { key: "inferenceHttpProxy", category: "connection", group: "proxy", label: "HTTP Proxy", labelZh: "HTTP 代理", kind: "url", placeholder: "http://127.0.0.1:7890", keywords: ["proxy", "http", "network", "inferenceHttpProxy"] },
  { key: "inferenceHttpsProxy", category: "connection", group: "proxy", label: "HTTPS Proxy", labelZh: "HTTPS 代理", kind: "url", placeholder: "http://127.0.0.1:7890", keywords: ["proxy", "https", "network", "inferenceHttpsProxy"] },
  { key: "inferenceNoProxy", category: "connection", group: "proxy", label: "No Proxy", labelZh: "代理绕过列表 (No Proxy)", kind: "text", placeholder: "127.0.0.1,localhost,.corp.internal", keywords: ["noproxy", "no_proxy", "bypass", "proxy"] },

  // Connectors & Plugins
  { key: "managedMcpServers", category: "connectors", group: "mcp", label: "Managed MCP servers", labelZh: "托管 MCP 服务器", kind: "mcpServers", keywords: ["mcp", "connectors", "servers", "tools"] },
  { key: "orgPluginSettings", category: "plugins", group: "plugins", label: "Organization plugin tool policies", labelZh: "组织插件工具策略", kind: "orgPlugins", keywords: ["plugins", "org", "mcp", "policy", "tools"] },

  // Sandbox & Workspace
  { key: "requireCoworkFullVmSandbox", category: "sandbox", group: "sandbox", label: "Require Cowork full VM sandbox", labelZh: "强制 Cowork 使用完整虚拟机沙盒", kind: "boolean", keywords: ["vm", "sandbox", "cowork", "isolation"] },
  { key: "allowedWorkspaceFolders", category: "sandbox", group: "workspace", label: "Allowed workspace folders", labelZh: "允许的工作区目录", kind: "folderList", keywords: ["workspace", "folders", "directories", "paths", "sandbox"] },
  { key: "builtinBrowserEnabled", category: "sandbox", group: "capabilities", label: "Built-in browser", labelZh: "内置浏览器", kind: "boolean", keywords: ["browser", "capabilities", "sandbox", "builtinBrowserEnabled"] },
  { key: "isClaudeCodeForDesktopEnabled", category: "sandbox", group: "capabilities", label: "Claude Code for Desktop", labelZh: "桌面端 Claude Code", kind: "boolean", keywords: ["code", "local", "capabilities", "isClaudeCodeForDesktopEnabled"] },
  { key: "coworkTabEnabled", category: "sandbox", group: "capabilities", label: "Cowork tab", labelZh: "Cowork 标签页", kind: "boolean", keywords: ["cowork", "tab", "capabilities", "coworkTabEnabled"] },

  // Firewall & Network
  { key: "coworkEgressAllowedHosts", category: "egress", group: "egress", label: "Cowork egress allowed hosts", labelZh: "Cowork 出站放行主机", kind: "stringList", keywords: ["firewall", "egress", "network", "hosts", "allowlist"] },

  // Limits & Updates
  { key: "disableAutoUpdates", category: "limits", group: "updates", label: "Disable automatic updates", labelZh: "禁用自动更新", kind: "boolean", keywords: ["updates", "auto", "updater"] },
  { key: "autoUpdaterEnforcementHours", category: "limits", group: "updates", label: "Auto-updater enforcement window (hours)", labelZh: "自动更新强制窗口（小时）", kind: "number", placeholder: "72", keywords: ["updates", "enforcement", "hours", "autoUpdaterEnforcementHours"] },
  { key: "inferenceMaxTokensPerWindow", category: "limits", group: "limits", label: "Max tokens per window", labelZh: "单窗口最大 Token 数", kind: "number", placeholder: "1000000", keywords: ["tokens", "window", "limit", "cap", "inferenceMaxTokensPerWindow"] },
  { key: "inferenceTokenWindowHours", category: "limits", group: "limits", label: "Token limit window (hours)", labelZh: "Token 限额窗口（小时）", kind: "number", placeholder: "24", keywords: ["tokens", "window", "hours", "limit", "inferenceTokenWindowHours"] },
  { key: "chatSessionRetentionDays", category: "limits", group: "retention", label: "Chat session retention (days)", labelZh: "Chat 会话留存天数", kind: "number", placeholder: "30", keywords: ["retention", "chat", "days", "history", "chatSessionRetentionDays"] },
  { key: "codeSessionRetentionDays", category: "limits", group: "retention", label: "Code session retention (days)", labelZh: "Code 会话留存天数", kind: "number", placeholder: "30", keywords: ["retention", "code", "days", "history", "codeSessionRetentionDays"] },
  { key: "coworkSessionRetentionDays", category: "limits", group: "retention", label: "Cowork session retention (days)", labelZh: "Cowork 会话留存天数", kind: "number", placeholder: "30", keywords: ["retention", "cowork", "days", "history", "coworkSessionRetentionDays"] },

  // Telemetry & Privacy (+ OTLP)
  { key: "disableNonessentialTelemetry", category: "telemetry", group: "telemetry", label: "Disable nonessential telemetry", labelZh: "禁用非必要遥测", kind: "boolean", keywords: ["telemetry", "analytics", "privacy"] },
  { key: "disableEssentialTelemetry", category: "telemetry", group: "telemetry", label: "Disable essential telemetry", labelZh: "禁用必要遥测", kind: "boolean", keywords: ["telemetry", "crash", "privacy"] },
  { key: "disableNonessentialServices", category: "telemetry", group: "telemetry", label: "Disable nonessential services", labelZh: "禁用非必要网络服务", kind: "boolean", keywords: ["services", "privacy", "offline", "network"] },
  { key: "deploymentOrganizationUuid", category: "telemetry", group: "telemetry", label: "Deployment Organization UUID", labelZh: "部署组织 UUID", kind: "text", placeholder: "00000000-0000-0000-0000-000000000000", keywords: ["organization", "uuid", "telemetry"] },
  { key: "otlpEndpoint", category: "telemetry", group: "otlp", label: "OTLP Endpoint URL", labelZh: "OTLP 端点 URL", kind: "url", placeholder: "https://otel.example.com/v1/metrics", keywords: ["otel", "otlp", "endpoint", "telemetry", "metrics"] },
  { key: "otlpProtocol", category: "telemetry", group: "otlp", label: "OTLP Protocol", labelZh: "OTLP 协议", kind: "select", placeholder: "http/protobuf", keywords: ["otel", "otlp", "protocol", "grpc", "protobuf"] },
  { key: "otlpHeaders", category: "telemetry", group: "otlp", label: "OTLP Headers", labelZh: "OTLP 请求头", kind: "text", sensitive: true, placeholder: "Authorization=Bearer ...", keywords: ["otel", "otlp", "headers", "auth"] },
  { key: "otlpResourceAttributes", category: "telemetry", group: "otlp", label: "OTLP Resource Attributes", labelZh: "OTLP 资源属性", kind: "text", placeholder: "deployment.environment=prod,team=platform", keywords: ["otel", "otlp", "resource", "attributes"] },

  // Appearance
  { key: "disableDeploymentModeChooser", category: "appearance", group: "appearance", label: "Hide Anthropic sign-in option", labelZh: "隐藏 Anthropic 登录选项", kind: "boolean", keywords: ["chooser", "login", "1p", "3p", "hide", "appearance"] },
  { key: "deploymentDisplayName", category: "appearance", group: "appearance", label: "Deployment display name", labelZh: "部署显示名称", kind: "text", placeholder: "Acme AI", keywords: ["branding", "display", "name", "appearance"] },
  { key: "deploymentDisplaySubtitle", category: "appearance", group: "appearance", label: "Deployment display subtitle", labelZh: "部署副标题", kind: "text", placeholder: "Managed by Acme IT", keywords: ["branding", "subtitle", "appearance", "deploymentDisplaySubtitle"] },
  { key: "banner", category: "appearance", group: "appearance", label: "Organization notice banner", labelZh: "组织公告横幅", kind: "text", placeholder: "All prompts are subject to corporate policy.", keywords: ["banner", "notice", "organization", "appearance"] },

  // Remote Configuration (Bootstrap + nested bootstrapOidc)
  { key: "bootstrapUrl", category: "source", group: "source", label: "Bootstrap URL", labelZh: "Bootstrap URL", kind: "url", placeholder: "https://config.example.com/claude-desktop.json", keywords: ["bootstrap", "remote", "source", "url", "sync"] },
  { key: "bootstrapEnabled", category: "source", group: "source", label: "Enable remote bootstrap", labelZh: "启用远程 Bootstrap 同步", kind: "boolean", keywords: ["bootstrap", "enabled", "remote", "sync"] },
  { key: "bootstrapOidc.issuer", category: "source", group: "oidc", label: "OIDC Issuer URL", labelZh: "OIDC Issuer URL", kind: "url", placeholder: "https://login.example.com", keywords: ["oidc", "issuer", "sso", "bootstrap", "bootstrapOidc"] },
  { key: "bootstrapOidc.clientId", category: "source", group: "oidc", label: "OIDC Client ID", labelZh: "OIDC 客户端 ID", kind: "text", placeholder: "claude-desktop-client", keywords: ["oidc", "client", "bootstrap", "bootstrapOidc"] },
  { key: "bootstrapOidc.scopes", category: "source", group: "oidc", label: "OIDC Scopes", labelZh: "OIDC Scopes", kind: "text", placeholder: "openid profile email", keywords: ["oidc", "scopes", "bootstrap", "bootstrapOidc"] },
  { key: "bootstrapOidc.audience", category: "source", group: "oidc", label: "OIDC Audience", labelZh: "OIDC Audience", kind: "text", placeholder: "https://config.example.com", keywords: ["oidc", "audience", "bootstrap", "bootstrapOidc"] },
] as const;

export const SETUP_FIELD_MAP: Record<string, SetupFieldDescriptor> = Object.fromEntries(
  SETUP_FIELDS.map((field) => [field.key, field]),
);

export const SENSITIVE_BAG_KEYS = new Set<string>([
  "inferenceGatewayApiKey",
  "inferenceBedrockBearerToken",
  "inferenceFoundryApiKey",
  "inferenceVertexOAuthClientSecret",
  "inferenceOpenAIApiKey",
  "inferenceGeminiApiKey",
  "inferenceGrokApiKey",
  "otlpHeaders",
  ...SETUP_FIELDS.filter((f) => f.sensitive).map((f) => f.key),
]);

export const KNOWN_STRING_KEYS = new Set<string>(
  SETUP_FIELDS.filter(
    (f) =>
      !f.key.includes(".") &&
      f.key !== "otlpHeaders" &&
      f.key !== "otlpResourceAttributes" &&
      f.key !== "banner" &&
      (f.kind === "text" ||
        f.kind === "secret" ||
        f.kind === "url" ||
        f.kind === "filepath" ||
        f.kind === "select"),
  ).map((f) => f.key),
);

export const KNOWN_NUMBER_KEYS = new Set<string>(
  SETUP_FIELDS.filter((f) => f.kind === "number").map((f) => f.key),
);

export const KNOWN_STRING_LIST_KEYS = new Set<string>(
  SETUP_FIELDS.filter((f) => f.kind === "stringList" || f.kind === "folderList").map((f) => f.key),
);
