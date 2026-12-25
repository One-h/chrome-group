import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forgetManagedTab,
  getManagedTab,
  rememberManagedTab,
} from "./managed-tabs";

describe("managed tabs", () => {
  const group = { groupId: 7, groupName: "Dev" };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("skips reads and mutations when session storage is unavailable", async () => {
    vi.stubGlobal("chrome", { storage: {} });
    await rememberManagedTab(1, group);
    expect(await getManagedTab(1)).toBeUndefined();
    await forgetManagedTab(1);
  });

  it("allows reads and writes after a failed write", async () => {
    let data = { managedTabs: { "1": group } };
    const session = {
      get: async () => structuredClone(data),
      set: vi
        .fn(async (value: typeof data) => {
          data = value;
        })
        .mockRejectedValueOnce(new Error("Write failed")),
    };
    vi.stubGlobal("chrome", { storage: { session } });
    await expect(forgetManagedTab(1)).rejects.toThrow("Write failed");
    expect(await getManagedTab(1)).toEqual(group);
    await rememberManagedTab(2, group);
    await forgetManagedTab(1);
    expect(await getManagedTab(1)).toBeUndefined();
    expect(await getManagedTab(2)).toEqual(group);
  });
});
