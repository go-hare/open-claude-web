import { describe, expect, it, vi } from "vitest";
import type { BundledSkillRecord, CoworkSessionsBridge } from "../../../adapters/desktopBridge";
import { loadBuiltInSkills, OFFICIAL_COWORK_BUILTIN_SKILLS } from "./useBuiltInSkills";

const OFFICIAL_SIX_BUNDLED_SKILLS: BundledSkillRecord[] = [
  {
    skillId: "bundled:docx",
    name: "docx",
    description: "Create, read, and edit Word documents.",
    creatorType: "anthropic",
    source: "anthropic",
    enabled: true,
  },
  {
    skillId: "bundled:pdf",
    name: "pdf",
    description: "Create and manipulate PDF files.",
    creatorType: "anthropic",
    source: "anthropic",
    enabled: true,
  },
  {
    skillId: "bundled:pdf-reading",
    name: "pdf-reading",
    description: "Extract text and tables from PDF documents.",
    creatorType: "anthropic",
    source: "anthropic",
    enabled: true,
  },
  {
    skillId: "bundled:pptx",
    name: "pptx",
    description: "Build and edit PowerPoint slide decks.",
    creatorType: "anthropic",
    source: "anthropic",
    enabled: true,
  },
  {
    skillId: "bundled:xlsx",
    name: "xlsx",
    description: "Create and edit Excel spreadsheets.",
    creatorType: "anthropic",
    source: "anthropic",
    enabled: true,
  },
  {
    skillId: "bundled:frontend-design",
    name: "frontend-design",
    description: "Design distinctive production-grade web interfaces.",
    creatorType: "anthropic",
    source: "anthropic",
    enabled: true,
  },
];

describe("loadBuiltInSkills (Desktop bundled skills wiring)", () => {
  it("merges enabled Desktop bundled skills with cowork commands and official builtins without duplicates", async () => {
    const getSupportedCommands = vi.fn().mockResolvedValue([
      { name: "schedule", description: "Host schedule description", scope: "cowork" },
      { name: "pdf", description: "Host pdf override", scope: "cowork" },
      { name: "help", description: "Non-cowork slash command" },
    ]);
    const listBundledSkills = vi.fn().mockResolvedValue([
      ...OFFICIAL_SIX_BUNDLED_SKILLS,
      {
        skillId: "bundled:disabled-experimental",
        name: "disabled-experimental",
        description: "Should not appear when disabled",
        creatorType: "anthropic",
        source: "anthropic",
        enabled: false,
      },
      {
        skillId: "bundled:docx-dup",
        name: "docx",
        description: "Duplicate docx entry",
        creatorType: "anthropic",
        source: "anthropic",
        enabled: true,
      },
    ]);

    const skills = await loadBuiltInSkills({
      LocalAgentModeSessions: { getSupportedCommands } as unknown as CoworkSessionsBridge,
      Skills: { listBundledSkills },
    });

    const names = skills.map((skill) => skill.name);
    expect(new Set(names).size).toBe(names.length);

    for (const bundled of OFFICIAL_SIX_BUNDLED_SKILLS) {
      expect(names).toContain(bundled.name);
    }
    for (const official of OFFICIAL_COWORK_BUILTIN_SKILLS) {
      expect(names).toContain(official.name);
    }

    expect(names).not.toContain("disabled-experimental");
    expect(names).not.toContain("help");

    // Host cowork command description takes precedence over bundled/static fallback on overlap.
    expect(skills.find((skill) => skill.name === "schedule")?.description).toBe("Host schedule description");
    expect(skills.find((skill) => skill.name === "pdf")?.description).toBe("Host pdf override");
    expect(skills.find((skill) => skill.name === "frontend-design")?.description).toBe(
      "Design distinctive production-grade web interfaces.",
    );
  });

  it("falls back gracefully when desktopBridge.Skills is absent or rejects", async () => {
    const withoutSkills = await loadBuiltInSkills({
      LocalAgentModeSessions: {
        getSupportedCommands: vi.fn().mockResolvedValue([]),
      } as unknown as CoworkSessionsBridge,
    });
    expect(withoutSkills.map((skill) => skill.name)).toEqual(
      OFFICIAL_COWORK_BUILTIN_SKILLS.map((skill) => skill.name).sort((a, b) => a.localeCompare(b)),
    );

    const rejectingSkills = await loadBuiltInSkills({
      LocalAgentModeSessions: {
        getSupportedCommands: vi.fn().mockRejectedValue(new Error("host offline")),
      } as unknown as CoworkSessionsBridge,
      Skills: {
        listBundledSkills: vi.fn().mockRejectedValue(new Error("skills ipc unavailable")),
      },
    });
    expect(rejectingSkills.map((skill) => skill.name)).toEqual(
      OFFICIAL_COWORK_BUILTIN_SKILLS.map((skill) => skill.name).sort((a, b) => a.localeCompare(b)),
    );
  });

  it("still returns bundled skills even when getSupportedCommands is unavailable", async () => {
    const skills = await loadBuiltInSkills({
      Skills: {
        listBundledSkills: vi.fn().mockResolvedValue(OFFICIAL_SIX_BUNDLED_SKILLS),
      },
    });

    const names = skills.map((skill) => skill.name);
    expect(names).toContain("docx");
    expect(names).toContain("pdf");
    expect(names).toContain("pdf-reading");
    expect(names).toContain("pptx");
    expect(names).toContain("xlsx");
    expect(names).toContain("frontend-design");
    expect(names).toContain("consolidate-memory");
  });

  it("preserves bundled and official descriptions when a cowork command returns an empty description", async () => {
    const getSupportedCommands = vi.fn().mockResolvedValue([
      { name: "pdf", description: "", scope: "cowork" },
      { name: "schedule", description: "", scope: "cowork" },
    ]);
    const listBundledSkills = vi.fn().mockResolvedValue(OFFICIAL_SIX_BUNDLED_SKILLS);

    const skills = await loadBuiltInSkills({
      LocalAgentModeSessions: { getSupportedCommands } as unknown as CoworkSessionsBridge,
      Skills: { listBundledSkills },
    });

    expect(skills.find((skill) => skill.name === "pdf")?.description).toBe(
      "Create and manipulate PDF files.",
    );
    expect(skills.find((skill) => skill.name === "schedule")?.description).toBe(
      OFFICIAL_COWORK_BUILTIN_SKILLS.find((skill) => skill.name === "schedule")?.description,
    );
  });
});
