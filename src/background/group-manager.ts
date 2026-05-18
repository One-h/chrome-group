import type { RoutingRule } from "../shared/types";

export async function findGroupByTitle(
  windowId: number,
  title: string
): Promise<chrome.tabGroups.TabGroup | undefined> {
  const groups = await chrome.tabGroups.query({ windowId });
  return groups.find((group) => group.title === title);
}

export async function moveTabToGroup(params: {
  tabId: number;
  windowId: number;
  rule: RoutingRule;
  autoCollapseGroups: boolean;
  currentGroupId?: number;
}): Promise<number | null> {
  const { tabId, windowId, rule, autoCollapseGroups, currentGroupId } = params;

  try {
    const existingGroup = await findGroupByTitle(windowId, rule.groupName);
    const shouldCollapse = autoCollapseGroups || rule.collapse;

    if (existingGroup && existingGroup.id === currentGroupId) {
      await chrome.tabGroups.update(existingGroup.id, {
        title: rule.groupName,
        color: rule.color,
        collapsed: shouldCollapse
      });

      return existingGroup.id;
    }

    const groupId = await chrome.tabs.group(
      existingGroup
        ? { tabIds: [tabId], groupId: existingGroup.id }
        : { tabIds: [tabId] }
    );

    await chrome.tabGroups.update(groupId, {
      title: rule.groupName,
      color: rule.color,
      collapsed: shouldCollapse
    });

    return groupId;
  } catch (error) {
    console.warn("[Auto Tab Router] Failed to group tab", error);
    return null;
  }
}
