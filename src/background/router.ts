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
): Promise<void> {
  try {
    const { settings, rules } = routingState ?? (await getRoutingState());

    if (!settings.enabled) {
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

      if (managedTab && currentTab.groupId === managedTab.groupId) {
        await chrome.tabs.ungroup(tabId);
      }

      if (managedTab) {
        await forgetManagedTab(tabId);
      }

      return;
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
  } catch (error) {
    console.warn("[Auto Tab Router] Failed to route tab", error);
  }
}

export async function routeCurrentWindow(): Promise<void> {
  try {
    const [tabs, routingState] = await Promise.all([
      chrome.tabs.query({ lastFocusedWindow: true }),
      getRoutingState(),
    ]);
    const windowId = tabs.find(
      (tab) => typeof tab.windowId === "number",
    )?.windowId;
    if (typeof windowId !== "number") return;
    const windowContext = {
      windowId,
      groups: await getGroupsByTitle(windowId),
    };

    for (const tab of tabs) {
      if (typeof tab.id === "number") {
        await routeTab(tab.id, routingState, windowContext);
      }
    }
  } catch (error) {
    console.warn("[Auto Tab Router] Failed to route current window", error);
  }
}
