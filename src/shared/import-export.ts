import { GROUP_COLORS, MATCH_TYPES, MAX_DEBOUNCE_MS } from "./constants";
import type { ExportPayload, ExtensionSettings, RoutingRule } from "./types";
import { createId, safeNumber } from "./utils";

type RuleInput = Partial<RoutingRule> & Record<string, unknown>;

export function exportRulesPayload(
  rules: RoutingRule[],
  settings: ExtensionSettings,
): ExportPayload {
  return {
    version: 1,
    mode: "replace",
    rules: rules.map((rule) => ({
      enabled: rule.enabled,
      name: rule.name,
      matchType: rule.matchType,
      pattern: rule.pattern,
      groupName: rule.groupName,
      color: rule.color,
      collapse: rule.collapse,
      priority: rule.priority,
      order: rule.order,
    })),
    settings,
  };
}

export function validateRule(rule: Partial<RoutingRule>): string | null {
  if (!rule.name?.trim()) {
    return "Rule name is required.";
  }

  if (!rule.pattern?.trim()) {
    return "Pattern is required.";
  }

  if (!rule.groupName?.trim()) {
    return "Group name is required.";
  }

  if (!rule.matchType || !MATCH_TYPES.includes(rule.matchType)) {
    return "Match type is invalid.";
  }

  if (!rule.color || !GROUP_COLORS.includes(rule.color)) {
    return "Group color is invalid.";
  }

  if (typeof rule.priority !== "number" || !Number.isFinite(rule.priority)) {
    return "Priority must be a finite number.";
  }

  if (rule.matchType === "regex") {
    try {
      new RegExp(rule.pattern);
    } catch {
      return "Regex pattern is invalid.";
    }
  }

  return null;
}

export function createBlankRule(): RoutingRule {
  const now = Date.now();

  return {
    id: createId(),
    enabled: true,
    name: "",
    matchType: "domain_suffix",
    pattern: "",
    groupName: "",
    color: "blue",
    collapse: false,
    priority: 10,
    order: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export interface ParsedImportPayload {
  mode: "append" | "replace";
  rules: RoutingRule[];
  settings?: Partial<ExtensionSettings>;
}

export function parseImportPayload(rawValue: string): ParsedImportPayload {
  const parsed = JSON.parse(rawValue) as Partial<ExportPayload>;

  if (parsed.version !== 1) {
    throw new Error("Only import format version 1 is supported.");
  }

  if (!Array.isArray(parsed.rules)) {
    throw new Error("Import JSON must include a rules array.");
  }

  if (parsed.mode && !["append", "replace"].includes(parsed.mode)) {
    throw new Error("Import mode must be append or replace.");
  }

  return {
    mode: parsed.mode === "replace" ? "replace" : "append",
    rules: parsed.rules.map((inputRule, index) =>
      normalizeImportedRule(inputRule as RuleInput, index),
    ),
    settings:
      parsed.settings && typeof parsed.settings === "object"
        ? normalizeImportedSettings(parsed.settings)
        : undefined,
  };
}

function normalizeImportedRule(
  inputRule: RuleInput,
  index: number,
): RoutingRule {
  const now = Date.now();
  if (!MATCH_TYPES.includes(inputRule.matchType as RoutingRule["matchType"])) {
    throw new Error(`Rule ${index + 1}: Match type is invalid.`);
  }
  if (!GROUP_COLORS.includes(inputRule.color as RoutingRule["color"])) {
    throw new Error(`Rule ${index + 1}: Group color is invalid.`);
  }
  const matchType = inputRule.matchType as RoutingRule["matchType"];
  const color = inputRule.color as RoutingRule["color"];

  const rule: RoutingRule = {
    id: createId("imported"),
    enabled: typeof inputRule.enabled === "boolean" ? inputRule.enabled : true,
    name: String(inputRule.name || `Imported Rule ${index + 1}`),
    matchType,
    pattern: String(inputRule.pattern || ""),
    groupName: String(inputRule.groupName || ""),
    color,
    collapse:
      typeof inputRule.collapse === "boolean" ? inputRule.collapse : false,
    priority: safeNumber(inputRule.priority, 10),
    order: safeNumber(inputRule.order, index),
    createdAt: now,
    updatedAt: now,
  };

  const validationError = validateRule(rule);

  if (validationError) {
    throw new Error(`Rule ${index + 1}: ${validationError}`);
  }

  return rule;
}

function normalizeImportedSettings(
  inputSettings: Partial<ExtensionSettings>,
): Partial<ExtensionSettings> {
  const settings: Partial<ExtensionSettings> = { theme: "system" };

  if (
    inputSettings.theme === "light" ||
    inputSettings.theme === "dark" ||
    inputSettings.theme === "system"
  )
    settings.theme = inputSettings.theme;
  if (inputSettings.locale === "zh-CN" || inputSettings.locale === "en") {
    settings.locale = inputSettings.locale;
  }

  for (const key of [
    "enabled",
    "autoCollapseGroups",
    "ignorePinnedTabs",
    "ignoreInternalPages",
    "moveExistingGroupedTabs",
    "debugMode",
  ] as const) {
    if (typeof inputSettings[key] === "boolean") {
      settings[key] = inputSettings[key];
    }
  }

  if (
    typeof inputSettings.debounceMs === "number" &&
    Number.isFinite(inputSettings.debounceMs)
  ) {
    settings.debounceMs = Math.min(
      MAX_DEBOUNCE_MS,
      Math.max(0, inputSettings.debounceMs),
    );
  }

  return settings;
}
