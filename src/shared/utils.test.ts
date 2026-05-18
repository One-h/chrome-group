import { describe, expect, it } from "vitest";
import { shouldIgnoreUrl } from "./utils";

describe("shouldIgnoreUrl", () => {
  it("ignores browser internal URLs", () => {
    expect(shouldIgnoreUrl("chrome://extensions")).toBe(true);
    expect(shouldIgnoreUrl("chrome://newtab/")).toBe(true);
    expect(shouldIgnoreUrl("about:blank")).toBe(true);
    expect(shouldIgnoreUrl("devtools://devtools/bundled")).toBe(true);
    expect(shouldIgnoreUrl("chrome-extension://abc/options.html")).toBe(true);
    expect(shouldIgnoreUrl("file:///Users/example/index.html")).toBe(true);
  });

  it("allows normal web URLs", () => {
    expect(shouldIgnoreUrl("https://github.com")).toBe(false);
    expect(shouldIgnoreUrl("http://localhost:5173")).toBe(false);
  });
});
