import { GROUP_COLORS, MATCH_TYPES } from "./constants";
import type { ExportPayload, ExtensionSettings, RoutingRule } from "./types";
import { createId, safeNumber } from "./utils";

type RuleInput = Partial<RoutingRule> & Record<string, unknown>;

export function exportRulesPayload(
  rules: RoutingRule[],
  settings: ExtensionSettings
): ExportPayload {
  return {
    version: 1,
    rules: rules.map(({ id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rule }) => rule),
    settings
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
    createdAt: now,
    updatedAt: now
  };
}

export interface ParsedImportPayload {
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

  return {
    rules: parsed.rules.map((inputRule, index) => normalizeImportedRule(inputRule as RuleInput, index)),
    settings:
      parsed.settings && typeof parsed.settings === "object"
        ? normalizeImportedSettings(parsed.settings)
        : undefined
  };
}

function normalizeImportedRule(inputRule: RuleInput, index: number): RoutingRule {
  const now = Date.now();
  const matchType = MATCH_TYPES.includes(inputRule.matchType as RoutingRule["matchType"])
    ? (inputRule.matchType as RoutingRule["matchType"])
    : "domain_suffix";
  const color = GROUP_COLORS.includes(inputRule.color as RoutingRule["color"])
    ? (inputRule.color as RoutingRule["color"])
    : "blue";

  const rule: RoutingRule = {
    id: createId("imported"),
    enabled: typeof inputRule.enabled === "boolean" ? inputRule.enabled : true,
    name: String(inputRule.name || `Imported Rule ${index + 1}`),
    matchType,
    pattern: String(inputRule.pattern || ""),
    groupName: String(inputRule.groupName || ""),
    color,
    collapse: typeof inputRule.collapse === "boolean" ? inputRule.collapse : false,
    priority: safeNumber(inputRule.priority, 10),
    createdAt: now,
    updatedAt: now
  };

  const validationError = validateRule(rule);

  if (validationError) {
    throw new Error(`Rule ${index + 1}: ${validationError}`);
  }

  return rule;
}

function normalizeImportedSettings(
  inputSettings: Partial<ExtensionSettings>
): Partial<ExtensionSettings> {
  const settings: Partial<ExtensionSettings> = {};

  for (const key of [
    "enabled",
    "autoCollapseGroups",
    "ignorePinnedTabs",
    "ignoreInternalPages",
    "moveExistingGroupedTabs",
    "debugMode"
  ] as const) {
    if (typeof inputSettings[key] === "boolean") {
      settings[key] = inputSettings[key];
    }
  }

  if (typeof inputSettings.debounceMs === "number" && Number.isFinite(inputSettings.debounceMs)) {
    settings.debounceMs = Math.max(0, inputSettings.debounceMs);
  }

  return settings;
}
