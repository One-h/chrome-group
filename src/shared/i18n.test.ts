import { describe, expect, it } from "vitest";
import {
  colorLabel,
  conflictLabel,
  errorLabel,
  matchTypeLabel,
  translate,
} from "./i18n";

describe("i18n", () => {
  it("translates and interpolates interface messages", () => {
    expect(translate("zh-CN", "ruleCount", { count: 3 })).toBe("3 条规则");
    expect(translate("en", "ruleCount", { count: 3 })).toBe("3 rules");
  });

  it("localizes rule metadata", () => {
    expect(matchTypeLabel("zh-CN", "domain_suffix")).toBe("域名及子域名");
    expect(matchTypeLabel("en", "domain_suffix")).toBe("Domain and subdomains");
    expect(colorLabel("zh-CN", "cyan")).toBe("青色");
    expect(colorLabel("en", "cyan")).toBe("Cyan");
  });

  it("localizes structured conflict details", () => {
    const conflict = {
      ruleId: "two",
      kind: "duplicate-match" as const,
      detail: "One",
    };
    expect(conflictLabel("zh-CN", conflict)).toContain("One");
    expect(conflictLabel("en", conflict)).toContain("One");
  });

  it("localizes import errors without leaking mixed-language messages", () => {
    expect(
      errorLabel(
        "zh-CN",
        new Error("Rule 2: Pattern is required."),
        "importFailed",
      ),
    ).toBe("第 2 条规则：请输入匹配内容。");
    expect(
      errorLabel("en", new Error("unexpected internal error"), "importFailed"),
    ).toBe("Import failed.");
  });
});
