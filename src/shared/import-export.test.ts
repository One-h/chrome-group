import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_SETTINGS } from "./constants";
import { exportRulesPayload, parseImportPayload } from "./import-export";

describe("rule import and export", () => {
  it("accepts the bundled example rules", () => {
    const raw = readFileSync(
      new URL("../../auto-tab-router-history-import.json", import.meta.url),
      "utf8",
    );
    expect(parseImportPayload(raw).rules.length).toBeGreaterThan(0);
  });

  it("adds stable order to legacy imports and clamps debounce", () => {
    const result = parseImportPayload(
      JSON.stringify({
        version: 1,
        rules: [
          {
            enabled: true,
            name: "Example",
            matchType: "domain_suffix",
            pattern: "example.com",
            groupName: "示例",
            color: "blue",
            collapse: false,
            priority: 10,
          },
        ],
        settings: { debounceMs: -100 },
      }),
    );

    expect(result.rules[0].order).toBe(0);
    expect(result.mode).toBe("append");
    expect(result.settings?.debounceMs).toBe(0);
  });

  it("rejects invalid regex rules", () => {
    expect(() =>
      parseImportPayload(
        JSON.stringify({
          version: 1,
          rules: [
            {
              name: "Bad regex",
              matchType: "regex",
              pattern: "[",
              groupName: "错误",
              color: "red",
            },
          ],
        }),
      ),
    ).toThrow("Regex pattern is invalid");
  });

  it("rejects unknown match types instead of silently changing them", () => {
    expect(() =>
      parseImportPayload(
        JSON.stringify({
          version: 1,
          rules: [
            {
              name: "Unknown",
              matchType: "wildcard",
              pattern: "example.com",
              groupName: "错误",
              color: "red",
            },
          ],
        }),
      ),
    ).toThrow("Match type is invalid");
  });

  it("does not export internal ids or timestamps", () => {
    const imported = parseImportPayload(
      JSON.stringify({
        version: 1,
        rules: [
          {
            name: "One",
            matchType: "domain",
            pattern: "example.com",
            groupName: "One",
            color: "blue",
          },
        ],
      }),
    );
    const payload = exportRulesPayload(imported.rules, DEFAULT_SETTINGS);
    expect(payload.mode).toBe("replace");
    expect(payload.rules[0]).not.toHaveProperty("id");
    expect(payload.rules[0]).toHaveProperty("order", 0);
  });

  it("preserves explicit replacement imports", () => {
    const result = parseImportPayload(
      JSON.stringify({
        version: 1,
        mode: "replace",
        rules: [
          {
            name: "One",
            matchType: "domain",
            pattern: "example.com",
            groupName: "One",
            color: "blue",
          },
        ],
      }),
    );
    expect(result.mode).toBe("replace");
  });
});
it("keeps explicit themes and supports legacy settings", () => {
  for (const theme of ["dark", "light", "system", undefined, "unknown"]) {
    const settings = parseImportPayload(
      JSON.stringify({
        version: 1,
        rules: [],
        settings: { locale: "en", theme },
      }),
    ).settings;
    const current = { ...DEFAULT_SETTINGS, theme: "dark" };
    expect({ ...current, ...settings }.theme).toBe(
      theme === "system" || theme === "light" ? theme : "dark",
    );
    if (theme === undefined || theme === "unknown")
      expect(settings).not.toHaveProperty("theme");
    else expect(settings?.theme).toBe(theme);
  }
});
