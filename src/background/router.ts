import {
  getGroupsByTitle,
  moveTabToGroup,
  type GroupLookup,
} from "./group-manager";
import { matchRule } from "./rule-matcher";
import { getRoutingState, type RoutingState } from "./config-cache";
import {
  forgetManagedTab,
  getManagedTab,
  rememberManagedTab,
} from "./managed-tabs";
import { shouldIgnoreUrl } from "../shared/utils";

export async function routeTab(
  tabId: number,
  routingState?: RoutingState,
  windowContext?: { windowId: number; groups: GroupLookup },
  options: { force?: boolean } = {},
): Promise<{ groupId: number; moved: boolean } | "ungrouped" | void> {
  try {
    const { settings, rules } = routingState ?? (await getRoutingState());

    if (!settings.enabled && !options.force) {
      return;
    }

    const currentTab = await chrome.tabs.get(tabId);

    if (
      !currentTab.url ||
      (windowContext && currentTab.windowId !== windowContext.windowId)
    ) {
      return;
    }

    if (settings.ignoreInternalPages && shouldIgnoreUrl(currentTab.url)) {
      return;
    }

    if (currentTab.pinned && settings.ignorePinnedTabs) {
      return;
    }

    let managedTab = undefined;
    if (currentTab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
      managedTab = await getManagedTab(tabId);
      if (!settings.moveExistingGroupedTabs && !managedTab) return;
    }

    const matchedRule = matchRule(currentTab.url, rules, true);

    if (!matchedRule) {
      managedTab ??= await getManagedTab(tabId);

      const removed = managedTab && currentTab.groupId === managedTab.groupId;
      if (removed) {
        await chrome.tabs.ungroup(tabId);
      }

      if (managedTab) {
        await forgetManagedTab(tabId);
      }

      return removed ? "ungrouped" : undefined;
    }

    if (typeof currentTab.windowId !== "number") {
      return;
    }

    const groupId = await moveTabToGroup({
      tabId,
      windowId: currentTab.windowId,
      rule: matchedRule,
      autoCollapseGroups: settings.autoCollapseGroups,
      currentGroupId: currentTab.groupId,
      groups: windowContext?.groups,
    });

    if (groupId !== null) {
      await rememberManagedTab(tabId, {
        groupId,
        groupName: matchedRule.groupName,
      });
    }

    if (settings.debugMode && groupId !== null) {
      console.debug("[Auto Tab Router] moved tab", {
        tabId,
        groupId,
        matchedRule,
      });
    }
    if (groupId != null)
      return { groupId, moved: groupId !== currentTab.groupId };
  } catch (error) {
    console.warn("[Auto Tab Router] Failed to route tab", error);
  }
}

export async function routeCurrentWindow(allWindows = false) {
  const [tabs, state] = await Promise.all([
    chrome.tabs.query(allWindows ? {} : { lastFocusedWindow: true }),
    getRoutingState(),
  ]);
  const windows = new Map<number, GroupLookup>();
  const destinations = new Set<number>();
  let groupedCount = 0,
    ungroupedCount = 0;
  for (const { id, windowId, groupId } of tabs) {
    if (typeof id !== "number" || typeof windowId !== "number") continue;
    const groups = windows.get(windowId) ?? (await getGroupsByTitle(windowId));
    windows.set(windowId, groups);
    const result = await routeTab(
      id,
      state,
      { windowId, groups },
      { force: true },
    );
    if (!result || (result !== "ungrouped" && !result.moved)) continue;
    // Moving the last tab destroys its old group. Look it up again if needed.
    if (groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
      for (const [name, group] of groups)
        if (group.id === groupId) groups.delete(name);
    }
    if (result === "ungrouped") ungroupedCount++;
    else {
      groupedCount++;
      destinations.add(result.groupId);
    }
  }
  return { groupedCount, ungroupedCount, groupCount: destinations.size };
}
