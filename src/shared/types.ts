export type GroupColor =
  | "grey"
  | "blue"
  | "red"
  | "yellow"
  | "green"
  | "pink"
  | "purple"
  | "cyan"
  | "orange";

export type MatchType =
  "domain" | "domain_suffix" | "url_contains" | "url_prefix" | "regex";

export type Locale = "zh-CN" | "en";

export interface RoutingRule {
  id: string;
  enabled: boolean;
  name: string;
  matchType: MatchType;
  pattern: string;
  groupName: string;
  color: GroupColor;
  collapse: boolean;
  priority: number;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface ExtensionSettings {
  theme: "system" | "light" | "dark";
  locale: Locale;
  enabled: boolean;
  autoCollapseGroups: boolean;
  ignorePinnedTabs: boolean;
  ignoreInternalPages: boolean;
  moveExistingGroupedTabs: boolean;
  debounceMs: number;
  debugMode: boolean;
}

export interface StorageSchema {
  rules: RoutingRule[];
  settings: ExtensionSettings;
}

export interface ExportPayload {
  version: 1;
  mode?: "append" | "replace";
  rules: Array<
    Omit<RoutingRule, "id" | "createdAt" | "updatedAt"> &
      Partial<Pick<RoutingRule, "id" | "createdAt" | "updatedAt">>
  >;
  settings?: Partial<ExtensionSettings>;
}

export type RuntimeMessage =
  | { type: "ROUTE_CURRENT_WINDOW" }
  | { type: "ROUTE_ALL_WINDOWS" }
  | { type: "ROUTE_TAB"; tabId: number }
  | { type: "GET_STATUS" };

export interface RuntimeStatus {
  enabled: boolean;
  ruleCount: number;
}

export interface RuleConflict {
  ruleId: string;
  kind: "duplicate-match" | "group-style";
  detail: string;
}
