import { describe, expect, it } from "vitest";
import { matchRule, matchesRule } from "./rule-matcher";
import type { RoutingRule } from "../shared/types";

function createRule(overrides: Partial<RoutingRule>): RoutingRule {
  return {
    id: "rule",
    enabled: true,
    name: "Rule",
    matchType: "domain",
    pattern: "github.com",
    groupName: "开发",
    color: "blue",
    collapse: false,
    priority: 10,
    order: 0,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe("matchesRule", () => {
  it("matches exact domains", () => {
    const rule = createRule({ matchType: "domain", pattern: "github.com" });

    expect(matchesRule("https://github.com/settings", rule)).toBe(true);
    expect(matchesRule("https://gist.github.com", rule)).toBe(false);
  });

  it("matches domain suffixes", () => {
    const rule = createRule({
      matchType: "domain_suffix",
      pattern: "github.com",
    });

    expect(matchesRule("https://github.com", rule)).toBe(true);
    expect(matchesRule("https://docs.github.com", rule)).toBe(true);
    expect(matchesRule("https://notgithub.com", rule)).toBe(false);
  });

  it("matches URL contains and prefix rules", () => {
    expect(
      matchesRule(
        "https://github.com/my-company/project-a",
        createRule({
          matchType: "url_contains",
          pattern: "github.com/my-company",
        }),
      ),
    ).toBe(true);
    expect(
      matchesRule(
        "https://github.com/my-company/project-a",
        createRule({
          matchType: "url_prefix",
          pattern: "https://github.com/my-company",
        }),
      ),
    ).toBe(true);
  });

  it("matches regex rules and ignores invalid regex", () => {
    expect(
      matchesRule(
        "https://github.com/openai/issues",
        createRule({
          matchType: "regex",
          pattern: "^https://github\\.com/[^/]+/issues",
        }),
      ),
    ).toBe(true);
    expect(
      matchesRule(
        "https://github.com/openai/issues",
        createRule({ matchType: "regex", pattern: "[" }),
      ),
    ).toBe(false);
  });

  it("prefers higher priority rules and preserves order for ties", () => {
    const rules = [
      createRule({
        id: "low",
        groupName: "低",
        matchType: "domain_suffix",
        priority: 1,
      }),
      createRule({
        id: "high",
        groupName: "高",
        matchType: "domain_suffix",
        priority: 99,
      }),
    ];

    expect(matchRule("https://docs.github.com", rules)?.id).toBe("high");

    const tiedRules = [
      createRule({
        id: "first",
        groupName: "一",
        matchType: "domain_suffix",
        priority: 10,
        order: 1,
      }),
      createRule({
        id: "second",
        groupName: "二",
        matchType: "domain_suffix",
        priority: 10,
        order: 2,
      }),
    ];

    expect(matchRule("https://docs.github.com", tiedRules)?.id).toBe("first");
  });
});
