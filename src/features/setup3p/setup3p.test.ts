import { afterEach, describe, expect, it, vi } from "vitest";
import { matchRoute } from "../../app/routes";
import {
  computeBootstrapLockState,
  isMdmBootstrapOrigin,
  normalizeMcpProbeResult,
  normalizeOrgPluginScanResult,
  setup3pBridge,
  type BootstrapState,
} from "./setup3pBridge";
import { parseOptionalNumber } from "./SetupFieldPrimitives";
import {
  INFERENCE_PROVIDERS,
  SETUP_CATEGORIES,
  extractFirewallHostGroups,
  filterFieldsByQuery,
  formatFirewallAllowlistTxt,
  formatKeyValueRecord,
  getBannerText,
  getBootstrapOidc,
  hasSensitiveValues,
  isForbiddenKey,
  normalizeBagForWrite,
  readOrgPluginPolicies,
  redactSensitiveBag,
  sanitizeImportedValue,
  updateBannerValue,
  validateSetupBag,
  writeOrgPluginPolicies,
  type SetupBag,
} from "./setup3pSchema";

describe("setup3pSchema", () => {
  it("exposes all 9 official 2.31226.1 categories and 5 providers", () => {
    expect(SETUP_CATEGORIES.map((c) => c.id)).toEqual([
      "connection",
      "connectors",
      "plugins",
      "sandbox",
      "egress",
      "limits",
      "telemetry",
      "appearance",
      "source",
    ]);
    expect(INFERENCE_PROVIDERS.map((p) => p.id)).toEqual([
      "gateway",
      "bedrock",
      "vertex",
      "foundry",
      "mantle",
    ]);
  });

  it("preserves unknown enterprise bag keys and normalizes proxy & model fields on round-trip", () => {
    const input: SetupBag = {
      inferenceProvider: "gateway",
      inferenceGatewayBaseUrl: "  https://gw.corp.internal/anthropic  ",
      inferenceGatewayApiKey: "  sk-secret-123  ",
      inferenceHttpProxy: "  http://127.0.0.1:7890 ",
      inferenceHttpsProxy: " http://127.0.0.1:7891 ",
      inferenceNoProxy: " 127.0.0.1,localhost ",
      inferenceModels: [
        { name: "  claude-sonnet-4-6  ", supports1m: true },
        { name: "   " },
      ],
      customEnterpriseFlag: true,
      nestedUnknownBag: { team: "platform", tier: 2 },
    };

    const normalized = normalizeBagForWrite(input);

    expect(normalized.inferenceGatewayBaseUrl).toBe("https://gw.corp.internal/anthropic");
    expect(normalized.inferenceGatewayApiKey).toBe("sk-secret-123");
    expect(normalized.inferenceHttpProxy).toBe("http://127.0.0.1:7890");
    expect(normalized.inferenceHttpsProxy).toBe("http://127.0.0.1:7891");
    expect(normalized.inferenceNoProxy).toBe("127.0.0.1,localhost");
    expect(normalized.inferenceModels).toEqual([{ name: "claude-sonnet-4-6", supports1m: true }]);
    // Unknown enterprise keys survive verbatim
    expect(normalized.customEnterpriseFlag).toBe(true);
    expect(normalized.nestedUnknownBag).toEqual({ team: "platform", tier: 2 });
  });

  it("validates required provider fields, proxy URLs, and SSO/OAuth pairs", () => {
    const missingGw = validateSetupBag({ inferenceProvider: "gateway" });
    expect(missingGw.isValid).toBe(false);
    expect(missingGw.missingRequired.map((i) => i.key)).toContain("inferenceGatewayBaseUrl");

    const invalidUrl = validateSetupBag({
      inferenceProvider: "gateway",
      inferenceGatewayBaseUrl: "not-a-url",
      inferenceHttpProxy: "ftp://bad-proxy",
    });
    expect(invalidUrl.isValid).toBe(false);
    expect(invalidUrl.invalidFields.map((i) => i.key)).toEqual(
      expect.arrayContaining(["inferenceGatewayBaseUrl", "inferenceHttpProxy"]),
    );

    const partialBedrockSso = validateSetupBag({
      inferenceProvider: "bedrock",
      inferenceBedrockRegion: "us-east-1",
      inferenceBedrockSsoStartUrl: "https://org.awsapps.com/start",
    });
    expect(partialBedrockSso.isValid).toBe(false);
    expect(partialBedrockSso.missingRequired.map((i) => i.key)).toEqual(
      expect.arrayContaining([
        "inferenceBedrockSsoRegion",
        "inferenceBedrockSsoAccountId",
        "inferenceBedrockSsoRoleName",
      ]),
    );

    const validGateway = validateSetupBag({
      inferenceProvider: "gateway",
      inferenceGatewayBaseUrl: "https://gw.corp.internal/anthropic",
      inferenceHttpProxy: "http://127.0.0.1:7890",
      inferenceHttpsProxy: "http://127.0.0.1:7890",
      inferenceNoProxy: "127.0.0.1,localhost",
    });
    expect(validGateway.isValid).toBe(true);
    expect(validGateway.missingRequired).toHaveLength(0);
    expect(validGateway.invalidFields).toHaveLength(0);
  });

  it("redacts sensitive credentials and auth headers while keeping safe settings", () => {
    const bag: SetupBag = {
      inferenceProvider: "gateway",
      inferenceGatewayBaseUrl: "https://gw.corp.internal",
      inferenceGatewayApiKey: "sk-live-secret",
      inferenceGatewayHeaders: {
        Authorization: "Bearer super-secret",
        "X-Tenant": "acme",
      },
      inferenceVertexOAuthClientSecret: "oauth-secret",
    };

    expect(hasSensitiveValues(bag)).toBe(true);
    const redacted = redactSensitiveBag(bag);
    expect(redacted.inferenceGatewayApiKey).toBe("[REDACTED]");
    expect(redacted.inferenceVertexOAuthClientSecret).toBe("[REDACTED]");
    expect(redacted.inferenceGatewayHeaders).toEqual({
      Authorization: "[REDACTED]",
      "X-Tenant": "acme",
    });
    expect(redacted.inferenceGatewayBaseUrl).toBe("https://gw.corp.internal");
    expect(hasSensitiveValues({ inferenceProvider: "gateway", inferenceGatewayBaseUrl: "https://gw.corp.internal" })).toBe(
      false,
    );
  });

  it("extracts firewall host groups and formats .txt output", () => {
    const groups = extractFirewallHostGroups({
      inferenceProvider: "gateway",
      inferenceGatewayBaseUrl: "https://gw.corp.internal:8443/v1",
      inferenceHttpProxy: "http://proxy.corp.internal:8080",
      bootstrapUrl: "https://config.corp.internal/claude.json",
      managedMcpServers: [{ name: "jira", url: "https://mcp.corp.internal/jira" }],
      coworkEgressAllowedHosts: ["api.github.com"],
    });

    expect(groups.map((g) => g.fieldKey)).toEqual([
      "inferenceProvider",
      "inferenceHttpProxy",
      "bootstrapUrl",
      "managedMcpServers",
      "coworkEgressAllowedHosts",
    ]);
    expect(groups[0]?.hosts).toEqual(["gw.corp.internal:8443"]);
    expect(groups[1]?.hosts).toEqual(["http://proxy.corp.internal:8080"]);
    expect(groups[2]?.hosts).toEqual(["config.corp.internal"]);
    expect(groups[3]?.hosts).toEqual(["mcp.corp.internal"]);
    expect(groups[4]?.hosts).toEqual(["api.github.com"]);

    const txt = formatFirewallAllowlistTxt(groups);
    expect(txt).toContain("gw.corp.internal:8443");
    expect(txt).toContain("config.corp.internal");
    expect(txt).toContain("api.github.com");
  });

  it("filters fields across sections by query", () => {
    const proxyMatches = filterFieldsByQuery("proxy", { inferenceProvider: "gateway" });
    expect(proxyMatches.map((f) => f.key)).toEqual(
      expect.arrayContaining(["inferenceHttpProxy", "inferenceHttpsProxy", "inferenceNoProxy"]),
    );

    const bootstrapMatches = filterFieldsByQuery("bootstrap");
    expect(bootstrapMatches.some((f) => f.category === "source" && f.key === "bootstrapUrl")).toBe(
      true,
    );

    expect(filterFieldsByQuery("   ")).toEqual([]);
  });

  it("aligns Mantle, nested bootstrapOidc, OTLP telemetry, limits, sandbox, and appearance to official 2.31226.1 keys", () => {
    const mantleBag: SetupBag = {
      inferenceProvider: "mantle",
      inferenceBedrockRegion: "us-west-2",
      inferenceBedrockBearerToken: "bedrock-secret-token",
      builtinBrowserEnabled: false,
      isClaudeCodeForDesktopEnabled: true,
      coworkTabEnabled: false,
      inferenceMaxTokensPerWindow: 500000,
      inferenceTokenWindowHours: 12,
      autoUpdaterEnforcementHours: 48,
      chatSessionRetentionDays: 30,
      codeSessionRetentionDays: 60,
      coworkSessionRetentionDays: 90,
      deploymentDisplaySubtitle: "Managed by Acme IT",
      banner: "Corporate policy applies.",
      otlpEndpoint: "https://otel.corp.internal/v1/metrics",
      otlpProtocol: "http/protobuf",
      otlpHeaders: "Authorization=Bearer otel-secret",
      otlpResourceAttributes: "deployment.environment=prod",
      bootstrapUrl: "https://config.corp.internal/desktop.json",
      bootstrapOidc: {
        issuer: "  https://idp.corp.internal  ",
        clientId: "  desktop-client  ",
        scopes: "openid profile",
        audience: "https://config.corp.internal",
      },
    };

    const normalized = normalizeBagForWrite(mantleBag);
    expect(normalized.inferenceBedrockRegion).toBe("us-west-2");
    expect(normalized.bootstrapOidc).toEqual({
      issuer: "https://idp.corp.internal",
      clientId: "desktop-client",
      scopes: "openid profile",
      audience: "https://config.corp.internal",
    });
    expect(getBootstrapOidc(normalized).issuer).toBe("https://idp.corp.internal");
    expect(normalized.deploymentDisplaySubtitle).toBe("Managed by Acme IT");
    expect(normalized.banner).toBe("Corporate policy applies.");

    const validation = validateSetupBag(normalized);
    expect(validation.isValid).toBe(true);

    const groups = extractFirewallHostGroups(normalized);
    expect(groups.find((g) => g.fieldKey === "inferenceProvider")?.hosts).toEqual([
      "bedrock-mantle.us-west-2.api.aws",
    ]);
    expect(groups.find((g) => g.fieldKey === "bootstrapUrl")?.hosts).toEqual([
      "config.corp.internal",
      "idp.corp.internal",
    ]);
    expect(groups.find((g) => g.fieldKey === "otlpEndpoint")?.hosts).toEqual([
      "otel.corp.internal",
    ]);

    const redacted = redactSensitiveBag(normalized);
    expect(redacted.inferenceBedrockBearerToken).toBe("[REDACTED]");
    expect(redacted.otlpHeaders).toBe("[REDACTED]");

    const invalidOidcAndLimits = validateSetupBag({
      inferenceProvider: "mantle",
      bootstrapOidc: { issuer: "not-a-url" },
      otlpEndpoint: "ftp://bad",
      inferenceMaxTokensPerWindow: -10,
      autoUpdaterEnforcementHours: 0,
    });
    expect(invalidOidcAndLimits.isValid).toBe(false);
    expect(invalidOidcAndLimits.missingRequired.map((i) => i.key)).toContain("inferenceBedrockRegion");
    expect(invalidOidcAndLimits.invalidFields.map((i) => i.key)).toEqual(
      expect.arrayContaining([
        "bootstrapOidc.issuer",
        "otlpEndpoint",
        "inferenceMaxTokensPerWindow",
        "autoUpdaterEnforcementHours",
      ]),
    );
  });

  it("blocks prototype pollution keys across normalize, redact, and import sanitization, and prevents NaN numbers", () => {
    expect(isForbiddenKey("__proto__")).toBe(true);
    expect(isForbiddenKey("constructor")).toBe(true);
    expect(isForbiddenKey("prototype")).toBe(true);
    expect(isForbiddenKey("inferenceProvider")).toBe(false);

    const untrusted = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":"bad","prototype":"bad","inferenceProvider":"gateway","inferenceGatewayHeaders":{"__proto__":"evil","X-Ok":"1"},"orgPluginSettings":{"constructor":{"enabled":true},"safe":{"allowedTools":["read"]}}}',
    ) as SetupBag;

    const sanitized = sanitizeImportedValue(untrusted) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sanitized, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sanitized, "constructor")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sanitized, "prototype")).toBe(false);

    const normalized = normalizeBagForWrite(untrusted);
    expect(normalized.inferenceGatewayHeaders).toEqual({ "X-Ok": "1" });
    expect(normalized.orgPluginSettings).toEqual({ safe: { allowedTools: ["read"] } });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const redacted = redactSensitiveBag(untrusted);
    expect(Object.prototype.hasOwnProperty.call(redacted, "constructor")).toBe(false);

    expect(parseOptionalNumber("")).toBeUndefined();
    expect(parseOptionalNumber("   ")).toBeUndefined();
    expect(parseOptionalNumber("not-a-number")).toBeUndefined();
    expect(parseOptionalNumber("72")).toBe(72);
  });

  it("preserves object banner, object otlpResourceAttributes, JSON-string bootstrapOidc, and official array orgPluginSettings (including empty server policy)", () => {
    const input: SetupBag = {
      inferenceProvider: "gateway",
      inferenceGatewayBaseUrl: "https://gw.corp.internal",
      banner: {
        enabled: true,
        text: "  Notice  ",
        backgroundColor: "#222",
        textColor: "#fff",
        dismissible: false,
      },
      otlpResourceAttributes: {
        "service.name": "claude",
        "deployment.environment": "prod",
      },
      bootstrapOidc: JSON.stringify({
        issuer: "https://idp.corp.internal",
        clientId: "win-reg-client",
        scopes: "openid profile",
      }),
      orgPluginSettings: [
        {
          serverName: "github",
          tools: [
            { toolName: "list_issues", permission: "allow" },
            { toolName: "delete_repo", permission: "ask" },
            { toolName: "force_push", permission: "block" },
          ],
        },
        {
          serverName: "pending-server",
          tools: [],
        },
      ],
    };

    const normalized = normalizeBagForWrite(input);

    // Official object banner survives with trimmed text and extra keys intact
    expect(normalized.banner).toEqual({
      enabled: true,
      text: "Notice",
      backgroundColor: "#222",
      textColor: "#fff",
      dismissible: false,
    });
    expect(getBannerText(normalized.banner)).toBe("Notice");
    expect(updateBannerValue(normalized.banner, "Updated notice")).toEqual({
      enabled: true,
      text: "Updated notice",
      backgroundColor: "#222",
      textColor: "#fff",
      dismissible: false,
    });
    expect(updateBannerValue(normalized.banner, "   ")).toBeUndefined();
    expect(updateBannerValue(undefined, "New banner")).toEqual({
      enabled: true,
      text: "New banner",
    });

    // Object otlpResourceAttributes survives verbatim and renders cleanly for display
    expect(normalized.otlpResourceAttributes).toEqual({
      "service.name": "claude",
      "deployment.environment": "prod",
    });
    expect(formatKeyValueRecord(normalized.otlpResourceAttributes)).toBe(
      "service.name=claude,deployment.environment=prod",
    );

    // JSON-string bootstrapOidc (Windows Registry MDM format) parses cleanly
    expect(getBootstrapOidc(input)).toEqual({
      issuer: "https://idp.corp.internal",
      clientId: "win-reg-client",
      scopes: "openid profile",
      audience: "",
    });
    expect(normalized.bootstrapOidc).toEqual({
      issuer: "https://idp.corp.internal",
      clientId: "win-reg-client",
      scopes: "openid profile",
    });

    // Official array orgPluginSettings survives including empty server policies
    expect(Array.isArray(normalized.orgPluginSettings)).toBe(true);
    expect(normalized.orgPluginSettings).toEqual([
      {
        serverName: "github",
        tools: [
          { toolName: "list_issues", permission: "allow" },
          { toolName: "delete_repo", permission: "ask" },
          { toolName: "force_push", permission: "block" },
        ],
      },
      {
        serverName: "pending-server",
        tools: [],
      },
    ]);

    // Pure converters round-trip both official array and legacy map without spreading array into object
    const parsedFromArray = readOrgPluginPolicies(normalized.orgPluginSettings);
    expect(parsedFromArray).toHaveLength(2);
    expect(writeOrgPluginPolicies(parsedFromArray, true)).toEqual(normalized.orgPluginSettings);

    const parsedFromLegacyMap = readOrgPluginPolicies({
      jira: { allowedTools: ["search"], blockedTools: ["delete"] },
      emptyServer: {},
    });
    expect(parsedFromLegacyMap).toEqual([
      {
        serverName: "jira",
        tools: [
          { toolName: "search", permission: "allow" },
          { toolName: "delete", permission: "block" },
        ],
      },
      { serverName: "emptyServer", tools: [] },
    ]);
    // Empty server policy in legacy map also persists through normalizeBagForWrite
    expect(normalizeBagForWrite({ orgPluginSettings: { emptyServer: {} } }).orgPluginSettings).toEqual({
      emptyServer: {},
    });
  });
});

describe("setup3pBridge IPC wiring", () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it("delegates listConfigs, readConfig, writeConfig, setAppliedConfig, relaunchApp, and bootstrap state to window['claude.settings']", async () => {
    const listConfigs = vi.fn().mockResolvedValue({
      appliedId: "cfg-1",
      entries: [{ id: "cfg-1", name: "Corp Gateway", provider: "gateway" }],
      isManaged: false,
      platform: "darwin",
    });
    const readConfig = vi.fn().mockResolvedValue({
      ok: true,
      config: { inferenceProvider: "gateway", inferenceGatewayBaseUrl: "https://gw.corp.internal" },
    });
    const writeConfig = vi.fn().mockResolvedValue({ ok: true });
    const setAppliedConfig = vi.fn().mockResolvedValue(true);
    const relaunchApp = vi.fn().mockResolvedValue(true);
    const bootstrapSample: BootstrapState = {
      configured: true,
      url: "https://config.corp.internal/claude.json",
      origin: "local",
      health: "ok",
      pendingUserCode: "ABCD-EFGH",
      suppliedKeys: ["inferenceGatewayBaseUrl"],
    };
    const getInitialBootstrapStateState = vi.fn().mockResolvedValue(bootstrapSample);
    const unsubSpy = vi.fn();
    let capturedListener: ((state: BootstrapState) => void) | undefined;
    const onBootstrapStateUpdate = vi.fn((cb: (state: BootstrapState) => void) => {
      capturedListener = cb;
      return unsubSpy;
    });

    (globalThis as { window?: unknown }).window = {
      "claude.settings": {
        Custom3pSetup: {
          listConfigs,
          readConfig,
          writeConfig,
          setAppliedConfig,
          relaunchApp,
          getInitialBootstrapStateState,
          onBootstrapState_$store$_update: onBootstrapStateUpdate,
        },
      },
    };

    const listed = await setup3pBridge.listConfigs();
    expect(listed.appliedId).toBe("cfg-1");
    expect(listConfigs).toHaveBeenCalledTimes(1);

    const read = await setup3pBridge.readConfig("cfg-1");
    expect(read.ok).toBe(true);
    expect(readConfig).toHaveBeenCalledWith("cfg-1");

    const written = await setup3pBridge.writeConfig("cfg-1", { inferenceProvider: "gateway" });
    expect(written.ok).toBe(true);
    expect(writeConfig).toHaveBeenCalledWith("cfg-1", { inferenceProvider: "gateway" });

    const applied = await setup3pBridge.setAppliedConfig("cfg-1");
    expect(applied).toBe(true);
    expect(setAppliedConfig).toHaveBeenCalledWith("cfg-1");

    await setup3pBridge.relaunchApp();
    expect(relaunchApp).toHaveBeenCalledTimes(1);

    const initialBootstrap = await setup3pBridge.getInitialBootstrapStateState();
    expect(initialBootstrap?.pendingUserCode).toBe("ABCD-EFGH");
    expect(getInitialBootstrapStateState).toHaveBeenCalledTimes(1);

    const listener = vi.fn();
    const unsub = setup3pBridge.subscribeBootstrapState(listener);
    capturedListener?.({ ...bootstrapSample, pendingUserCode: "WXYZ-1234" });
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ pendingUserCode: "WXYZ-1234" }));
    unsub();
    expect(unsubSpy).toHaveBeenCalledTimes(1);
  });

  it("handles discriminated-union MCP probe results, forgetMcpOAuth, and separate triggerInteractiveAuth vs triggerBootstrapAuth", async () => {
    const probeMcpServer = vi
      .fn()
      .mockResolvedValueOnce({ kind: "ok", serverName: "jira", latencyMs: 42, tools: ["search", "create"] })
      .mockResolvedValueOnce({ kind: "auth" })
      .mockResolvedValueOnce({ kind: "err", title: "Timeout", message: "Timed out after 10s", code: "ETIMEDOUT" });
    const authorizeAndProbeMcpServer = vi.fn().mockResolvedValue({
      kind: "ok",
      serverName: "jira",
      latencyMs: 85,
      tools: ["search"],
    });
    const forgetMcpOAuth = vi.fn().mockResolvedValue(undefined);
    const triggerInteractiveAuth = vi.fn().mockResolvedValue({ ok: true });
    const triggerBootstrapAuth = vi.fn().mockResolvedValue({
      ok: true,
      state: { configured: true, health: "ok", lastSyncAt: 12345 },
    });

    (globalThis as { window?: unknown }).window = {
      "claude.settings": {
        Custom3pSetup: {
          probeMcpServer,
          authorizeAndProbeMcpServer,
          forgetMcpOAuth,
          triggerBootstrapAuth,
        },
      },
      "claude.web": {
        LocalAgentModeSessions: {
          triggerInteractiveAuth,
        },
      },
    };

    const okProbe = await setup3pBridge.probeMcpServer({ name: "jira", url: "https://mcp.corp.internal" });
    expect(okProbe).toEqual({
      kind: "ok",
      serverName: "jira",
      serverVersion: undefined,
      transport: undefined,
      latencyMs: 42,
      tools: ["search", "create"],
    });

    const authProbe = await setup3pBridge.probeMcpServer({ name: "jira", url: "https://mcp.corp.internal" });
    expect(authProbe).toEqual({ kind: "auth" });

    const errProbe = await setup3pBridge.probeMcpServer({ name: "jira", url: "https://mcp.corp.internal" });
    expect(errProbe).toEqual({
      kind: "err",
      title: "Timeout",
      message: "Timed out after 10s",
      code: "ETIMEDOUT",
      request: undefined,
      latencyMs: undefined,
    });

    const authedProbe = await setup3pBridge.authorizeAndProbeMcpServer({ name: "jira", url: "https://mcp.corp.internal" });
    expect(authedProbe.kind).toBe("ok");
    if (authedProbe.kind === "ok") {
      expect(authedProbe.latencyMs).toBe(85);
      expect(authedProbe.tools).toEqual(["search"]);
    }

    await setup3pBridge.forgetMcpOAuth("jira");
    expect(forgetMcpOAuth).toHaveBeenCalledWith("jira");

    const interactiveRes = await setup3pBridge.triggerInteractiveAuth();
    expect(interactiveRes.ok).toBe(true);
    expect(triggerInteractiveAuth).toHaveBeenCalledTimes(1);
    expect(triggerBootstrapAuth).not.toHaveBeenCalled();

    const bootstrapRes = await setup3pBridge.triggerBootstrapAuth({ url: "https://cfg.corp.internal" });
    expect(bootstrapRes.ok).toBe(true);
    expect(bootstrapRes.state?.health).toBe("ok");
    expect(triggerBootstrapAuth).toHaveBeenCalledWith({ url: "https://cfg.corp.internal" });

    // Direct normalizer check for malformed input
    expect(normalizeMcpProbeResult(null).kind).toBe("err");
  });

  it("normalizes Desktop and official scanOrgPlugins wire shapes safely without throwing on null mcpServers or object authors", async () => {
    const scanOrgPlugins = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        mountPath: "/Library/Application Support/Claude/plugins",
        skipped: 2,
        plugins: [
          {
            name: "acme-tools",
            version: "1.2.0",
            description: "Org tools",
            author: { name: "Acme", email: "ops@acme.com" },
            mcpServers: {
              fs: { command: "npx" },
              remote: { url: "https://mcp.acme.com/sse", transport: "sse" },
            },
            skills: ["deploy", { name: "triage" }],
            agents: null,
            commands: { lint: "./lint.md" },
            hooks: "pre-commit",
          },
          {
            name: "minimal-plugin",
            version: null,
            description: null,
            author: { name: "Acme" },
            mcpServers: null,
            skills: null,
            agents: null,
            commands: null,
            hooks: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: false,
        error: "EACCES",
        mountPath: "/Library/Application Support/Claude/plugins",
        skipped: 0,
        plugins: [],
      });

    (globalThis as { window?: unknown }).window = {
      "claude.settings": {
        Custom3pSetup: { scanOrgPlugins },
      },
    };

    const okScan = await setup3pBridge.scanOrgPlugins();
    expect(okScan).toEqual({
      dirStatus: "ok",
      dirError: undefined,
      sourcePath: "/Library/Application Support/Claude/plugins",
      entryCount: 4,
      plugins: [
        {
          name: "acme-tools",
          version: "1.2.0",
          author: "Acme <ops@acme.com>",
          description: "Org tools",
          manifestStatus: undefined,
          manifestDetail: undefined,
          skills: ["deploy", "triage"],
          agents: [],
          commands: ["lint"],
          hooks: ["pre-commit"],
          mcpServers: [
            { name: "fs", command: "npx" },
            { name: "remote", transport: "sse", url: "https://mcp.acme.com/sse" },
          ],
        },
        {
          name: "minimal-plugin",
          version: undefined,
          author: "Acme",
          description: undefined,
          manifestStatus: undefined,
          manifestDetail: undefined,
          skills: [],
          agents: [],
          commands: [],
          hooks: [],
          mcpServers: [],
        },
      ],
    });
    expect(okScan?.plugins[1]?.mcpServers.map((s) => s.name)).toEqual([]);

    const errScan = await setup3pBridge.scanOrgPlugins();
    expect(errScan).toEqual({
      dirStatus: "error",
      dirError: "EACCES",
      sourcePath: "/Library/Application Support/Claude/plugins",
      entryCount: 0,
      plugins: [],
    });

    // Official shape passes through cleanly
    const officialScan = normalizeOrgPluginScanResult({
      dirStatus: "ok",
      sourcePath: "/Library/Application Support/Claude/org-plugins",
      entryCount: 1,
      plugins: [{ name: "official-plug", author: "Corp", mcpServers: [{ name: "jira", transport: "http" }] }],
    });
    expect(officialScan?.sourcePath).toBe("/Library/Application Support/Claude/org-plugins");
    expect(officialScan?.plugins[0]?.mcpServers).toEqual([{ name: "jira", transport: "http" }]);
  });

  it("computes bootstrap lock state so local 3p users and non-applied configs are never locked out", () => {
    expect(isMdmBootstrapOrigin("mdm")).toBe(true);
    expect(isMdmBootstrapOrigin("managed")).toBe(true);
    expect(isMdmBootstrapOrigin("local")).toBe(false);

    // 1. Local 3p mode (desktop reports configured: true, origin: "local", url: undefined) -> empty lockedKeys!
    const localResult = computeBootstrapLockState({
      isManaged: false,
      currentId: "cfg-1",
      appliedId: "cfg-1",
      bootstrapState: {
        configured: true,
        url: undefined,
        origin: "local",
        health: "ok",
        lastSyncAt: 1700000000000,
        suppliedKeys: ["inferenceProvider", "inferenceGatewayBaseUrl"],
      },
      draftBag: {
        inferenceProvider: "gateway",
        inferenceGatewayBaseUrl: "https://gw.local",
      },
    });
    expect(localResult.effectiveBootstrapState).toBeNull();
    expect(localResult.remoteBootstrapActive).toBe(false);
    expect(localResult.bootstrapConfigured).toBe(false);
    expect(localResult.lockedKeys.size).toBe(0);

    // 2. Non-applied config (currentId !== appliedId) even with real remote bootstrapUrl -> empty lockedKeys!
    const remoteState: BootstrapState = {
      configured: true,
      url: "https://config.corp.internal/claude.json",
      origin: "local",
      health: "ok",
      lastSyncAt: 1700000000000,
      suppliedKeys: ["inferenceProvider", "inferenceGatewayBaseUrl"],
    };
    const otherConfigResult = computeBootstrapLockState({
      isManaged: false,
      currentId: "cfg-2",
      appliedId: "cfg-1",
      bootstrapState: remoteState,
      draftBag: {
        bootstrapUrl: "https://config.corp.internal/claude.json",
        bootstrapEnabled: true,
      },
    });
    expect(otherConfigResult.effectiveBootstrapState).toBeNull();
    expect(otherConfigResult.remoteBootstrapActive).toBe(false);
    expect(otherConfigResult.lockedKeys.size).toBe(0);

    // 3. Applied config with matching synced remote bootstrapUrl -> suppliedKeys locked!
    const activeRemoteResult = computeBootstrapLockState({
      isManaged: false,
      currentId: "cfg-1",
      appliedId: "cfg-1",
      bootstrapState: remoteState,
      draftBag: {
        bootstrapUrl: "  https://config.corp.internal/claude.json  ",
        bootstrapEnabled: true,
      },
    });
    expect(activeRemoteResult.effectiveBootstrapState).toBe(remoteState);
    expect(activeRemoteResult.remoteBootstrapActive).toBe(true);
    expect(activeRemoteResult.bootstrapConfigured).toBe(true);
    expect([...activeRemoteResult.lockedKeys]).toEqual([
      "inferenceProvider",
      "inferenceGatewayBaseUrl",
    ]);

    // 4. Applied config where user disabled bootstrapEnabled -> unlocked
    const disabledRemoteResult = computeBootstrapLockState({
      isManaged: false,
      currentId: "cfg-1",
      appliedId: "cfg-1",
      bootstrapState: remoteState,
      draftBag: {
        bootstrapUrl: "https://config.corp.internal/claude.json",
        bootstrapEnabled: false,
      },
    });
    expect(disabledRemoteResult.remoteBootstrapActive).toBe(false);
    expect(disabledRemoteResult.lockedKeys.size).toBe(0);

    // 5. MDM / managed origin with real bootstrapUrl -> locked even without lastSyncAt
    const mdmState: BootstrapState = {
      configured: true,
      url: "https://mdm.corp.internal/claude.json",
      origin: "mdm",
      health: "ok",
      suppliedKeys: ["inferenceProvider"],
    };
    const mdmResult = computeBootstrapLockState({
      isManaged: true,
      currentId: "",
      appliedId: "",
      bootstrapState: mdmState,
      draftBag: {},
    });
    expect(mdmResult.isMdmBootstrap).toBe(true);
    expect(mdmResult.effectiveBootstrapState).toBe(mdmState);
    expect(mdmResult.remoteBootstrapActive).toBe(true);
    expect([...mdmResult.lockedKeys]).toEqual(["inferenceProvider"]);
  });
});

describe("publicRoutes standalone wiring", () => {
  it("matches /setup-desktop-3p and /device-code-verify as standalone routes", () => {
    const setupRoute = matchRoute("/setup-desktop-3p");
    expect(setupRoute.id).toBe("setup-desktop-3p");
    expect(setupRoute.frame).toBe("standalone");

    const deviceRoute = matchRoute("/device-code-verify");
    expect(deviceRoute.id).toBe("device-code-verify");
    expect(deviceRoute.frame).toBe("standalone");
  });
});
