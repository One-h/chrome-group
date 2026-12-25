import {
  DEFAULT_RULES,
  DEFAULT_SETTINGS,
  MAX_DEBOUNCE_MS,
  STORAGE_KEYS,
} from "./constants";
import type { ExtensionSettings, RoutingRule, StorageSchema } from "./types";
import { normalizeRuleOrder, sanitizeRules } from "./rules";

type StorageGetResult = Partial<Record<keyof StorageSchema, unknown>>;

function hasChromeStorage(): boolean {
  return typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
}

async function storageGet(
  keys: Array<keyof StorageSchema>,
): Promise<StorageGetResult> {
  if (!hasChromeStorage()) {
    return {};
  }

  return chrome.storage.local.get(keys) as Promise<StorageGetResult>;
}

async function storageSet(value: Partial<StorageSchema>): Promise<void> {
  if (!hasChromeStorage()) {
    return;
  }

  await chrome.storage.local.set(value);
}

export async function getRules(): Promise<RoutingRule[]> {
  const result = await storageGet([STORAGE_KEYS.RULES]);
  return sanitizeRules(result.rules) ?? [...DEFAULT_RULES];
}

export async function saveRules(rules: RoutingRule[]): Promise<void> {
  await storageSet({ rules: normalizeRuleOrder(rules) });
}

export async function getSettings(): Promise<ExtensionSettings> {
  const result = await storageGet([STORAGE_KEYS.SETTINGS]);
  const storedSettings =
    result.settings && typeof result.settings === "object"
      ? (result.settings as Partial<ExtensionSettings>)
      : {};

  const settings = {
    ...DEFAULT_SETTINGS,
    ...storedSettings,
  };

  return {
    theme:
      settings.theme === "light" || settings.theme === "dark"
        ? settings.theme
        : "system",
    locale:
      settings.locale === "en" || settings.locale === "zh-CN"
        ? settings.locale
        : DEFAULT_SETTINGS.locale,
    enabled:
      typeof settings.enabled === "boolean"
        ? settings.enabled
        : DEFAULT_SETTINGS.enabled,
    autoCollapseGroups:
      typeof settings.autoCollapseGroups === "boolean"
        ? settings.autoCollapseGroups
        : DEFAULT_SETTINGS.autoCollapseGroups,
    ignorePinnedTabs:
      typeof settings.ignorePinnedTabs === "boolean"
        ? settings.ignorePinnedTabs
        : DEFAULT_SETTINGS.ignorePinnedTabs,
    ignoreInternalPages:
      typeof settings.ignoreInternalPages === "boolean"
        ? settings.ignoreInternalPages
        : DEFAULT_SETTINGS.ignoreInternalPages,
    moveExistingGroupedTabs:
      typeof settings.moveExistingGroupedTabs === "boolean"
        ? settings.moveExistingGroupedTabs
        : DEFAULT_SETTINGS.moveExistingGroupedTabs,
    debounceMs:
      typeof settings.debounceMs === "number" &&
      Number.isFinite(settings.debounceMs)
        ? Math.min(MAX_DEBOUNCE_MS, Math.max(0, settings.debounceMs))
        : DEFAULT_SETTINGS.debounceMs,
    debugMode:
      typeof settings.debugMode === "boolean"
        ? settings.debugMode
        : DEFAULT_SETTINGS.debugMode,
  };
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await storageSet({ settings });
}

export async function saveStorageState(state: StorageSchema): Promise<void> {
  await storageSet({
    rules: normalizeRuleOrder(state.rules),
    settings: state.settings,
  });
}

export async function getStorageState(): Promise<StorageSchema> {
  const [rules, settings] = await Promise.all([getRules(), getSettings()]);
  return { rules, settings };
}

export async function initializeStorage(): Promise<void> {
  const result = await storageGet([STORAGE_KEYS.RULES, STORAGE_KEYS.SETTINGS]);
  const updates: Partial<StorageSchema> = {};

  const sanitizedRules = sanitizeRules(result.rules);
  if (!sanitizedRules) {
    updates.rules = [...DEFAULT_RULES];
  } else {
    const needsMigration =
      sanitizedRules.length !== (result.rules as unknown[]).length ||
      sanitizedRules.some(
        (rule, index) =>
          rule.order !== (result.rules as RoutingRule[])[index]?.order ||
          rule.groupName !==
            (result.rules as RoutingRule[])[index]?.groupName ||
          rule.color !== (result.rules as RoutingRule[])[index]?.color ||
          rule.collapse !== (result.rules as RoutingRule[])[index]?.collapse,
      );

    if (needsMigration) {
      updates.rules = sanitizedRules;
    }
  }

  if (!result.settings || typeof result.settings !== "object") {
    updates.settings = { ...DEFAULT_SETTINGS };
  } else {
    const normalizedSettings = {
      ...DEFAULT_SETTINGS,
      ...(result.settings as Partial<ExtensionSettings>),
    };

    if (
      JSON.stringify(normalizedSettings) !== JSON.stringify(result.settings)
    ) {
      updates.settings = normalizedSettings;
    }
  }

  if (Object.keys(updates).length > 0) {
    await storageSet(updates);
  }
}
