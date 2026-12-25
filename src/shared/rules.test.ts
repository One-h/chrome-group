import { describe, expect, it } from "vitest";
import type { RoutingRule } from "./types";
import {
  applyGroupStyle,
  findRuleConflicts,
  getGroupOptions,
  restoreRules,
  sanitizeRules,
  sortRulesForMatching,
} from "./rules";

function rule(id: string, overrides: Partial<RoutingRule> = {}): RoutingRule {
  return {
    id,
    enabled: true,
    name: id,
    matchType: "domain_suffix",
    pattern: `${id}.example.com`,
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

describe("rule utilities", () => {
  it("restores deleted rules once without overwriting newer edits", () => {
    const removed = [rule("a"), rule("b")];
    const newer = rule("a", { enabled: false });
    const once = restoreRules([newer, rule("c")], removed);
    expect(restoreRules(once, removed)).toEqual([newer, rule("c"), rule("b")]);
  });

  it("uses explicit order to break equal-priority ties", () => {
    const sorted = sortRulesForMatching([
      rule("late", { order: 2 }),
      rule("early", { order: 1 }),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(["early", "late"]);
  });

  it("applies one style to all rules in the same trimmed group", () => {
    const source = rule("source", {
      groupName: "开发 ",
      color: "red",
      collapse: true,
    });
    const result = applyGroupStyle([rule("other"), source], source);
    expect(
      result.map(({ groupName, color, collapse }) => ({
        groupName,
        color,
        collapse,
      })),
    ).toEqual([
      { groupName: "开发", color: "red", collapse: true },
      { groupName: "开发", color: "red", collapse: true },
    ]);
  });

  it("builds reusable existing-group choices with style and counts", () => {
    expect(
      getGroupOptions([
        rule("one", { groupName: "开发", color: "blue" }),
        rule("two", { groupName: " 开发 ", color: "blue" }),
        rule("three", {
          groupName: "AI",
          color: "purple",
          collapse: true,
        }),
      ]),
    ).toEqual([
      { name: "AI", color: "purple", collapse: true, ruleCount: 1 },
      { name: "开发", color: "blue", collapse: false, ruleCount: 2 },
    ]);
  });

  it("detects duplicate matches and inconsistent group styles", () => {
    const conflicts = findRuleConflicts([
      rule("one", { pattern: "example.com" }),
      rule("two", { pattern: "example.com", color: "red" }),
    ]);
    expect(conflicts).toHaveLength(2);
  });

  it("sanitizes legacy rules and drops malformed records", () => {
    const sanitized = sanitizeRules([
      { ...rule("legacy"), order: undefined, groupName: " 开发 " },
      null,
      { name: "broken" },
    ]);
    expect(sanitized).toHaveLength(1);
    expect(sanitized?.[0]).toMatchObject({
      id: "legacy",
      order: 0,
      groupName: "开发",
    });
  });
});
