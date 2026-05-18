import { moveTabToGroup } from "./group-manager";
import { matchRule } from "./rule-matcher";
import { getRules, getSettings } from "./storage";
import { shouldIgnoreUrl } from "../shared/utils";

export async function routeTab(tabId: number, tab?: chrome.tabs.Tab): Promise<void> {
  try {
    const [settings, rules] = await Promise.all([getSettings(), getRules()]);

    if (!settings.enabled) {
      return;
    }

    const currentTab = tab ?? (await chrome.tabs.get(tabId));

    if (!currentTab.url) {
      return;
    }

    if (settings.ignoreInternalPages && shouldIgnoreUrl(currentTab.url)) {
      return;
    }

    if (currentTab.pinned && settings.ignorePinnedTabs) {
      return;
    }

    if (!settings.moveExistingGroupedTabs && currentTab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
      return;
    }

    const matchedRule = matchRule(currentTab.url, rules);

    if (!matchedRule || typeof currentTab.windowId !== "number") {
      return;
    }

    const groupId = await moveTabToGroup({
      tabId,
      windowId: currentTab.windowId,
      rule: matchedRule,
      autoCollapseGroups: settings.autoCollapseGroups,
      currentGroupId: currentTab.groupId
    });

    if (settings.debugMode && groupId !== null) {
      console.debug("[Auto Tab Router] moved tab", { tabId, groupId, matchedRule });
    }
  } catch (error) {
    console.warn("[Auto Tab Router] Failed to route tab", error);
  }
}

export async function routeCurrentWindow(): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({ currentWindow: true });

    for (const tab of tabs) {
      if (typeof tab.id === "number") {
        await routeTab(tab.id, tab);
      }
    }
  } catch (error) {
    console.warn("[Auto Tab Router] Failed to route current window", error);
  }
}
