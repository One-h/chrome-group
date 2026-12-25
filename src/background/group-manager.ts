import type { RoutingRule } from "../shared/types";
import { normalizeGroupName } from "../shared/rules";

export type GroupLookup = Map<string, chrome.tabGroups.TabGroup>;
const groupLocks = new Map<string, Promise<void>>();

async function withGroupLock<T>(
  key: string,
  operation: () => Promise<T>,
): Promise<T> {
  const previous = groupLocks.get(key) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.catch(() => undefined).then(() => gate);
  groupLocks.set(key, queued);
  await previous.catch(() => undefined);

  try {
    return await operation();
  } finally {
    release();
    if (groupLocks.get(key) === queued) groupLocks.delete(key);
  }
}

export async function findGroupByTitle(
  windowId: number,
  title: string,
): Promise<chrome.tabGroups.TabGroup | undefined> {
  const groups = await chrome.tabGroups.query({ windowId });
  return groups.find((group) => group.title === normalizeGroupName(title));
}

export async function getGroupsByTitle(windowId: number): Promise<GroupLookup> {
  const groups = await chrome.tabGroups.query({ windowId });
  return new Map(
    groups
      .filter((group) => group.title)
      .map((group) => [normalizeGroupName(group.title ?? ""), group]),
  );
}

export async function moveTabToGroup(params: {
  tabId: number;
  windowId: number;
  rule: RoutingRule;
  autoCollapseGroups: boolean;
  currentGroupId?: number;
  groups?: GroupLookup;
}): Promise<number | null> {
  const { tabId, windowId, rule, autoCollapseGroups, currentGroupId, groups } =
    params;
  const groupName = normalizeGroupName(rule.groupName);

  return withGroupLock(`${windowId}:${groupName}`, async () => {
    try {
      const existingGroup =
        groups?.get(groupName) ?? (await findGroupByTitle(windowId, groupName));
      const shouldCollapse = autoCollapseGroups || rule.collapse;

      if (existingGroup && existingGroup.id === currentGroupId) {
        if (
          existingGroup.title !== groupName ||
          existingGroup.color !== rule.color ||
          existingGroup.collapsed !== shouldCollapse
        ) {
          await chrome.tabGroups.update(existingGroup.id, {
            title: groupName,
            color: rule.color,
            collapsed: shouldCollapse,
          });
        }

        return existingGroup.id;
      }

      const groupId = await chrome.tabs.group(
        existingGroup
          ? { tabIds: [tabId], groupId: existingGroup.id }
          : { tabIds: [tabId], createProperties: { windowId } },
      );

      await chrome.tabGroups.update(groupId, {
        title: groupName,
        color: rule.color,
        collapsed: shouldCollapse,
      });

      groups?.set(groupName, {
        id: groupId,
        windowId,
        title: groupName,
        color: rule.color,
        collapsed: shouldCollapse,
      } as chrome.tabGroups.TabGroup);

      return groupId;
    } catch (error) {
      console.warn("[Auto Tab Router] Failed to group tab", error);
      return null;
    }
  });
}
