import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutingRule } from "../shared/types";

const mocks = vi.hoisted(() => ({
  moveTabToGroup: vi.fn(),
  getGroupsByTitle: vi.fn(),
  getRoutingState: vi.fn(),
  getManagedTab: vi.fn(),
  rememberManagedTab: vi.fn(),
  forgetManagedTab: vi.fn(),
}));

vi.mock("./group-manager", () => ({
  getGroupsByTitle: mocks.getGroupsByTitle,
  moveTabToGroup: mocks.moveTabToGroup,
}));
vi.mock("./config-cache", () => ({ getRoutingState: mocks.getRoutingState }));
vi.mock("./managed-tabs", () => ({
  getManagedTab: mocks.getManagedTab,
  rememberManagedTab: mocks.rememberManagedTab,
  forgetManagedTab: mocks.forgetManagedTab,
}));

vi.mock("./storage", () => ({ initializeStorage: vi.fn() }));

import { routeCurrentWindow, routeTab } from "./router";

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
  const get = vi.fn();
  const query = vi.fn();
  const ungroup = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("chrome", {
      tabs: { get, query, ungroup },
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
    get.mockResolvedValue({
      id: 1,
      url: "https://other.test",
      windowId: 1,
      groupId: 7,
    });
    await routeTab(1);
    expect(ungroup).toHaveBeenCalledWith(1);
    expect(mocks.forgetManagedTab).toHaveBeenCalledWith(1);
  });

  it("leaves user-managed groups alone", async () => {
    mocks.getManagedTab.mockResolvedValue(undefined);
    get.mockResolvedValue({
      id: 2,
      url: "https://other.test",
      windowId: 1,
      groupId: 8,
    });
    await routeTab(2);
    expect(ungroup).not.toHaveBeenCalled();
  });

  it("still cleans up its own group when moving manual groups is disabled", async () => {
    const state = await mocks.getRoutingState();
    mocks.getRoutingState.mockResolvedValue({
      ...state,
      settings: { ...state.settings, moveExistingGroupedTabs: false },
    });
    mocks.getManagedTab.mockResolvedValue({ groupId: 7, groupName: "示例" });
    get.mockResolvedValue({
      id: 4,
      url: "https://other.test",
      windowId: 1,
      groupId: 7,
    });
    await routeTab(4);
    expect(ungroup).toHaveBeenCalledWith(4);
  });

  it("records the group after a successful route", async () => {
    mocks.moveTabToGroup.mockResolvedValue(9);
    get.mockResolvedValue({
      id: 3,
      url: "https://www.example.com",
      windowId: 1,
      groupId: -1,
    });
    await routeTab(3);
    expect(mocks.rememberManagedTab).toHaveBeenCalledWith(3, {
      groupId: 9,
      groupName: "示例",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("uses the latest URL and window when the debounce timer fires", async () => {
    vi.useFakeTimers();
    const onUpdated = { addListener: vi.fn() };
    const event = { addListener: vi.fn() };
    Object.assign(chrome, {
      runtime: { onInstalled: event, onMessage: event },
      storage: { onChanged: event },
      tabs: { get, onCreated: event, onRemoved: event, onUpdated },
    });
    const state = await mocks.getRoutingState();
    state.settings.debounceMs = 300;
    await import("./service-worker");
    const oldTab = {
      id: 5,
      url: "https://other.test",
      windowId: 1,
      groupId: -1,
    };
    onUpdated.addListener.mock.calls[0][0](5, { url: oldTab.url }, oldTab);
    await vi.advanceTimersByTimeAsync(299);
    expect(get).not.toHaveBeenCalled();
    get.mockResolvedValue({
      ...oldTab,
      url: "https://example.com",
      windowId: 2,
    });
    await vi.advanceTimersByTimeAsync(1);
    expect(get).toHaveBeenCalledWith(5);
    expect(mocks.moveTabToGroup).toHaveBeenCalledWith(
      expect.objectContaining({ tabId: 5, windowId: 2 }),
    );
  });

  it("routes only tabs still in the last focused window using their latest state", async () => {
    const tab = { windowId: 7, groupId: -1, url: "https://example.com" };
    query.mockResolvedValue([1, 2, 3].map((id) => ({ ...tab, id })));
    get
      .mockResolvedValueOnce({ ...tab, pinned: true })
      .mockResolvedValueOnce({ ...tab, windowId: 8 })
      .mockResolvedValueOnce(tab);
    const groups = new Map();
    mocks.getGroupsByTitle.mockResolvedValue(groups);
    await routeCurrentWindow();
    expect(query).toHaveBeenCalledWith({ lastFocusedWindow: true });
    expect(mocks.getGroupsByTitle).toHaveBeenCalledWith(7);
    expect(mocks.moveTabToGroup).toHaveBeenCalledOnce();
    expect(mocks.moveTabToGroup).toHaveBeenCalledWith(
      expect.objectContaining({ tabId: 3, windowId: 7, groups }),
    );
  });
});
