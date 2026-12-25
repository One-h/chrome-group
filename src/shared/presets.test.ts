import { it, expect } from "vitest";
import { addPresets, presets } from "./presets";
import { DEFAULT_RULES } from "./constants";
import { renameGroup, applyGroupStyle } from "./rules";
it("appends once per normalized pattern and match type without changing existing styles", () => {
  const custom = {
    ...DEFAULT_RULES[0],
    pattern: " GITHUB.COM. ",
    groupName: "Dev",
    color: "red" as const,
    collapse: true,
  };
  const rules = addPresets([custom], [presets[0], presets[0]], "en");
  expect(rules).toHaveLength(5);
  expect(rules[0]).toEqual(custom);
  expect(rules.every((r) => r.color === "red" && r.collapse)).toBe(true);
  expect(
    addPresets([{ ...custom, matchType: "domain" }], [presets[0]], "en"),
  ).toHaveLength(6);
  const all = addPresets([], presets, "en");
  expect(addPresets(all, presets, "zh-CN")).toEqual(all);
  expect(addPresets(rules, presets, "zh-CN")).toHaveLength(17);
});
it("merges into the destination style even when it comes later, then updates all members", () => {
  const rules = renameGroup(DEFAULT_RULES, DEFAULT_RULES[0].groupName, " AI ");
  expect(rules.every((r) => r.color === "purple" && r.groupName === "AI")).toBe(
    true,
  );
  expect(
    applyGroupStyle(rules, {
      ...rules[0],
      color: "pink",
      collapse: true,
    }).every((r) => r.collapse && r.color === "pink"),
  ).toBe(true);
});
