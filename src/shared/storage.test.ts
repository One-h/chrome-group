import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRules, getSettings, initializeStorage } from "./storage";

describe("storage normalization", () => {
  const get = vi.fn();
  const set = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("chrome", { storage: { local: { get, set } } });
  });

  it("migrates legacy rules and rejects invalid settings types", async () => {
    get.mockResolvedValue({
      rules: [
        {
          id: "legacy",
          name: "Legacy",
          matchType: "domain",
          pattern: "example.com",
          groupName: " Legacy ",
          color: "blue",
          priority: 3,
        },
      ],
      settings: { enabled: "yes", debounceMs: -20 },
    });

    expect(await getRules()).toMatchObject([
      { id: "legacy", order: 0, groupName: "Legacy" },
    ]);
    expect(await getSettings()).toMatchObject({
      theme: "system",
      enabled: true,
      debounceMs: 0,
    });
  });

  it("writes only when initialization needs a migration", async () => {
    get.mockResolvedValue({ rules: [], settings: {} });
    await initializeStorage();
    expect(set).toHaveBeenCalledOnce();
    expect(set.mock.calls[0][0]).toHaveProperty("settings");
    expect(set.mock.calls[0][0]).not.toHaveProperty("rules");
  });
});

describe("installation language", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it.each([
    ["zh-TW", "en-US", "zh-CN", "开发"],
    ["en-GB", "zh-CN", "en", "Dev"],
    ["fr", "zh-CN", "en", "Dev"],
    [undefined, "zh-Hans", "zh-CN", "开发"],
    [undefined, "de", "en", "Dev"],
  ])(
    "initializes from Chrome %s and navigator %s",
    async (ui, language, locale, groupName) => {
      const set = vi.fn();
      vi.stubGlobal("navigator", { language });
      vi.stubGlobal("chrome", {
        i18n: ui ? { getUILanguage: () => ui } : undefined,
        storage: { local: { get: async () => ({}), set } },
      });
      vi.resetModules();
      const storage = await import("./storage");
      await storage.initializeStorage();
      expect(set.mock.calls[0][0]).toMatchObject({
        settings: { locale },
        rules: [{ groupName }, { groupName: "AI" }],
      });
      expect((await storage.getSettings()).locale).toBe(locale);
      expect((await storage.getRules())[0].groupName).toBe(groupName);
    },
  );

  it("preserves the user's locale and custom groups on startup", async () => {
    const set = vi.fn();
    vi.stubGlobal("chrome", {
      i18n: { getUILanguage: () => "zh-CN" },
      storage: { local: { get: async () => saved, set } },
    });
    vi.resetModules();
    const { DEFAULT_SETTINGS, DEFAULT_RULES } = await import("./constants");
    const saved = {
      settings: { ...DEFAULT_SETTINGS, locale: "en", enabled: false },
      rules: [{ ...DEFAULT_RULES[0], groupName: "My projects" }],
    };
    const storage = await import("./storage");
    await storage.initializeStorage();
    expect(set).not.toHaveBeenCalled();
    expect(await storage.getStorageState()).toEqual(saved);
  });
});
