import { beforeEach, describe, expect, it, vi } from "vitest";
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
    expect(await getSettings()).toMatchObject({ enabled: true, debounceMs: 0 });
  });

  it("writes only when initialization needs a migration", async () => {
    get.mockResolvedValue({ rules: [], settings: {} });
    await initializeStorage();
    expect(set).toHaveBeenCalledOnce();
    expect(set.mock.calls[0][0]).toHaveProperty("settings");
    expect(set.mock.calls[0][0]).not.toHaveProperty("rules");
  });
});
