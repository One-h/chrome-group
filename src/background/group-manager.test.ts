import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutingRule } from "../shared/types";
import { moveTabToGroup } from "./group-manager";

const routingRule: RoutingRule = {
  id: "rule",
  enabled: true,
  name: "Rule",
  matchType: "domain_suffix",
  pattern: "example.com",
  groupName: " 示例 ",
  color: "blue",
  collapse: false,
  priority: 10,
  order: 0,
  createdAt: 1,
  updatedAt: 1,
};

describe("moveTabToGroup", () => {
  const group = vi.fn();
  let created = false;

  beforeEach(() => {
    vi.clearAllMocks();
    created = false;
    group.mockResolvedValue(5);
    vi.stubGlobal("chrome", {
      tabs: { group },
      tabGroups: {
        query: vi.fn(async () =>
          created
            ? [
                {
                  id: 5,
                  windowId: 1,
                  title: "示例",
                  color: "blue",
                  collapsed: false,
                },
              ]
            : [],
        ),
        update: vi.fn(async () => {
          created = true;
        }),
      },
    });
  });

  it("serializes concurrent creation of the same named group", async () => {
    await Promise.all([
      moveTabToGroup({
        tabId: 1,
        windowId: 1,
        rule: routingRule,
        autoCollapseGroups: false,
      }),
      moveTabToGroup({
        tabId: 2,
        windowId: 1,
        rule: routingRule,
        autoCollapseGroups: false,
      }),
    ]);

    expect(group).toHaveBeenNthCalledWith(1, {
      tabIds: [1],
      createProperties: { windowId: 1 },
    });
    expect(group).toHaveBeenNthCalledWith(2, { tabIds: [2], groupId: 5 });
  });
});
