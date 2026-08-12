import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutingRule } from "../shared/types";

const mocks = vi.hoisted(() => ({
  moveTabToGroup: vi.fn(),
  getRoutingState: vi.fn(),
  getManagedTab: vi.fn(),
  rememberManagedTab: vi.fn(),
  forgetManagedTab: vi.fn(),
}));

vi.mock("./group-manager", () => ({
  getGroupsByTitle: vi.fn(),
  moveTabToGroup: mocks.moveTabToGroup,
}));
vi.mock("./config-cache", () => ({ getRoutingState: mocks.getRoutingState }));
vi.mock("./managed-tabs", () => ({
  getManagedTab: mocks.getManagedTab,
  rememberManagedTab: mocks.rememberManagedTab,
  forgetManagedTab: mocks.forgetManagedTab,
}));

import { routeTab } from "./router";

function rule(): RoutingRule {
  return {
    id: "example",
    enabled: true,
    name: "Example",
    matchType: "domain_suffix",
    pattern: "example.com",
    groupName: "示例",
    color: "blue",
    collapse: false,
    priority: 10,
    order: 0,
    createdAt: 1,
    updatedAt: 1,
  };
}

describe("routeTab", () => {
  const ungroup = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("chrome", {
      tabs: { get: vi.fn(), ungroup },
      tabGroups: { TAB_GROUP_ID_NONE: -1 },
    });
    mocks.getRoutingState.mockResolvedValue({
      settings: {
        locale: "zh-CN",
        enabled: true,
        autoCollapseGroups: false,
        ignorePinnedTabs: true,
        ignoreInternalPages: true,
        moveExistingGroupedTabs: true,
        debounceMs: 0,
        debugMode: false,
      },
      rules: [rule()],
    });
  });

  it("ungroups only a previously managed tab after its URL stops matching", async () => {
    mocks.getManagedTab.mockResolvedValue({ groupId: 7, groupName: "示例" });
    await routeTab(1, {
      id: 1,
      url: "https://other.test",
      windowId: 1,
      groupId: 7,
    } as chrome.tabs.Tab);
    expect(ungroup).toHaveBeenCalledWith(1);
    expect(mocks.forgetManagedTab).toHaveBeenCalledWith(1);
  });

  it("leaves user-managed groups alone", async () => {
    mocks.getManagedTab.mockResolvedValue(undefined);
    await routeTab(2, {
      id: 2,
      url: "https://other.test",
      windowId: 1,
      groupId: 8,
    } as chrome.tabs.Tab);
    expect(ungroup).not.toHaveBeenCalled();
  });

  it("still cleans up its own group when moving manual groups is disabled", async () => {
    const state = await mocks.getRoutingState();
    mocks.getRoutingState.mockResolvedValue({
      ...state,
      settings: { ...state.settings, moveExistingGroupedTabs: false },
    });
    mocks.getManagedTab.mockResolvedValue({ groupId: 7, groupName: "示例" });
    await routeTab(4, {
      id: 4,
      url: "https://other.test",
      windowId: 1,
      groupId: 7,
    } as chrome.tabs.Tab);
    expect(ungroup).toHaveBeenCalledWith(4);
  });

  it("records the group after a successful route", async () => {
    mocks.moveTabToGroup.mockResolvedValue(9);
    await routeTab(3, {
      id: 3,
      url: "https://www.example.com",
      windowId: 1,
      groupId: -1,
    } as chrome.tabs.Tab);
    expect(mocks.rememberManagedTab).toHaveBeenCalledWith(3, {
      groupId: 9,
      groupName: "示例",
    });
  });
});
