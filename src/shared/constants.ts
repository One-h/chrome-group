import type {
  ExtensionSettings,
  GroupColor,
  Locale,
  MatchType,
  RoutingRule,
} from "./types";

export const STORAGE_KEYS = {
  RULES: "rules",
  SETTINGS: "settings",
} as const;

export const GROUP_COLORS: GroupColor[] = [
  "grey",
  "blue",
  "red",
  "yellow",
  "green",
  "pink",
  "purple",
  "cyan",
  "orange",
];

export const MATCH_TYPES: MatchType[] = [
  "domain",
  "domain_suffix",
  "url_contains",
  "url_prefix",
  "regex",
];

export const MAX_DEBOUNCE_MS = 10_000;

function detectLocale(): Locale {
  const uiLanguage =
    typeof chrome !== "undefined" ? chrome.i18n?.getUILanguage?.() : undefined;
  const language = uiLanguage || globalThis.navigator?.language;
  return language?.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  theme: "system",
  locale: detectLocale(),
  enabled: true,
  autoCollapseGroups: false,
  ignorePinnedTabs: true,
  ignoreInternalPages: true,
  moveExistingGroupedTabs: true,
  debounceMs: 300,
  debugMode: false,
};

const DEFAULT_RULE_TIMESTAMP = 1_700_000_000_000;

export const DEFAULT_RULES: RoutingRule[] = [
  {
    id: "default_github",
    enabled: true,
    name: "GitHub",
    matchType: "domain_suffix",
    pattern: "github.com",
    groupName: DEFAULT_SETTINGS.locale === "zh-CN" ? "开发" : "Dev",
    color: "blue",
    collapse: false,
    priority: 10,
    order: 0,
    createdAt: DEFAULT_RULE_TIMESTAMP,
    updatedAt: DEFAULT_RULE_TIMESTAMP,
  },
  {
    id: "default_openai",
    enabled: true,
    name: "OpenAI",
    matchType: "domain_suffix",
    pattern: "openai.com",
    groupName: "AI",
    color: "purple",
    collapse: false,
    priority: 10,
    order: 1,
    createdAt: DEFAULT_RULE_TIMESTAMP,
    updatedAt: DEFAULT_RULE_TIMESTAMP,
  },
];

export const INTERNAL_URL_PREFIXES = [
  "chrome://",
  "chrome-extension://",
  "edge://",
  "about:",
  "devtools://",
  "file://",
];
