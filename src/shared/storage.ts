import { DEFAULT_RULES, DEFAULT_SETTINGS, STORAGE_KEYS } from "./constants";
import type { ExtensionSettings, RoutingRule, StorageSchema } from "./types";

type StorageGetResult = Partial<Record<keyof StorageSchema, unknown>>;

function hasChromeStorage(): boolean {
  return typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
}

async function storageGet(keys: Array<keyof StorageSchema>): Promise<StorageGetResult> {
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
  return Array.isArray(result.rules) ? (result.rules as RoutingRule[]) : [...DEFAULT_RULES];
}

export async function saveRules(rules: RoutingRule[]): Promise<void> {
  await storageSet({ rules });
}

export async function getSettings(): Promise<ExtensionSettings> {
  const result = await storageGet([STORAGE_KEYS.SETTINGS]);
  const storedSettings =
    result.settings && typeof result.settings === "object"
      ? (result.settings as Partial<ExtensionSettings>)
      : {};

  return {
    ...DEFAULT_SETTINGS,
    ...storedSettings
  };
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await storageSet({ settings });
}

export async function getStorageState(): Promise<StorageSchema> {
  const [rules, settings] = await Promise.all([getRules(), getSettings()]);
  return { rules, settings };
}

export async function initializeStorage(): Promise<void> {
  const result = await storageGet([STORAGE_KEYS.RULES, STORAGE_KEYS.SETTINGS]);
  const updates: Partial<StorageSchema> = {};

  if (!Array.isArray(result.rules)) {
    updates.rules = [...DEFAULT_RULES];
  }

  if (!result.settings || typeof result.settings !== "object") {
    updates.settings = { ...DEFAULT_SETTINGS };
  } else {
    updates.settings = {
      ...DEFAULT_SETTINGS,
      ...(result.settings as Partial<ExtensionSettings>)
    };
  }

  if (Object.keys(updates).length > 0) {
    await storageSet(updates);
  }
}
