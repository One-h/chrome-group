import type { RoutingRule, RuleConflict } from "./types";
import { normalizeDomain } from "./utils";
import { GROUP_COLORS, MATCH_TYPES } from "./constants";

export interface GroupOption {
  name: string;
  color: RoutingRule["color"];
  collapse: boolean;
  ruleCount: number;
}

export function normalizeGroupName(value: string): string {
  return value.trim();
}

export function getGroupOptions(rules: RoutingRule[]): GroupOption[] {
  const groups = new Map<string, GroupOption>();

  for (const rule of rules) {
    const name = normalizeGroupName(rule.groupName);
    if (!name) continue;
    const existing = groups.get(name);
    if (existing) {
      existing.ruleCount += 1;
    } else {
      groups.set(name, {
        name,
        color: rule.color,
        collapse: rule.collapse,
        ruleCount: 1,
      });
    }
  }

  return [...groups.values()].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
}

export function sortRulesForMatching(rules: RoutingRule[]): RoutingRule[] {
  return [...rules].sort(
    (left, right) =>
      right.priority - left.priority ||
      left.order - right.order ||
      left.createdAt - right.createdAt,
  );
}

export function normalizeRuleOrder(rules: RoutingRule[]): RoutingRule[] {
  const groupStyles = new Map<
    string,
    Pick<RoutingRule, "color" | "collapse">
  >();

  return rules.map((rule, index) => {
    const groupName = normalizeGroupName(rule.groupName);
    const style = groupStyles.get(groupName) ?? {
      color: rule.color,
      collapse: rule.collapse,
    };
    groupStyles.set(groupName, style);

    return {
      ...rule,
      groupName,
      color: style.color,
      collapse: style.collapse,
      order: Number.isFinite(rule.order) ? rule.order : index,
    };
  });
}

export function sanitizeRules(value: unknown): RoutingRule[] | null {
  if (!Array.isArray(value)) return null;

  const rules = value.flatMap((input, index): RoutingRule[] => {
    if (!input || typeof input !== "object") return [];
    const rule = input as Partial<RoutingRule>;
    if (
      typeof rule.name !== "string" ||
      !rule.name.trim() ||
      typeof rule.pattern !== "string" ||
      !rule.pattern.trim() ||
      typeof rule.groupName !== "string" ||
      !rule.groupName.trim() ||
      !rule.matchType ||
      !MATCH_TYPES.includes(rule.matchType) ||
      !rule.color ||
      !GROUP_COLORS.includes(rule.color)
    ) {
      return [];
    }

    const now = Date.now();
    return [
      {
        id:
          typeof rule.id === "string" && rule.id
            ? rule.id
            : `migrated_${index}_${now}`,
        enabled: typeof rule.enabled === "boolean" ? rule.enabled : true,
        name: rule.name.trim(),
        matchType: rule.matchType,
        pattern: rule.pattern.trim(),
        groupName: rule.groupName,
        color: rule.color,
        collapse: typeof rule.collapse === "boolean" ? rule.collapse : false,
        priority:
          typeof rule.priority === "number" && Number.isFinite(rule.priority)
            ? rule.priority
            : 10,
        order:
          typeof rule.order === "number" && Number.isFinite(rule.order)
            ? rule.order
            : index,
        createdAt:
          typeof rule.createdAt === "number" && Number.isFinite(rule.createdAt)
            ? rule.createdAt
            : now,
        updatedAt:
          typeof rule.updatedAt === "number" && Number.isFinite(rule.updatedAt)
            ? rule.updatedAt
            : now,
      },
    ];
  });

  return normalizeRuleOrder(rules);
}

export function applyGroupStyle(
  rules: RoutingRule[],
  source: RoutingRule,
): RoutingRule[] {
  const groupName = normalizeGroupName(source.groupName);

  return rules.map((rule) =>
    normalizeGroupName(rule.groupName) === groupName
      ? {
          ...rule,
          groupName,
          color: source.color,
          collapse: source.collapse,
          updatedAt: rule.id === source.id ? source.updatedAt : Date.now(),
        }
      : rule,
  );
}

export function matchKey(rule: Pick<RoutingRule, "matchType" | "pattern">) {
  const pattern =
    rule.matchType === "domain" || rule.matchType === "domain_suffix"
      ? normalizeDomain(rule.pattern)
      : rule.pattern.trim();
  return rule.matchType + ":" + pattern;
}

export function restoreRules(current: RoutingRule[], removed: RoutingRule[]) {
  const ids = new Set(current.map((rule) => rule.id));
  return [...current, ...removed.filter((rule) => !ids.has(rule.id))];
}

export function renameGroup(rules: RoutingRule[], from: string, to: string) {
  const name = normalizeGroupName(to);
  const target = rules.find((rule) => rule.groupName === name);
  if (!name || name === from) return rules;
  return rules.map((rule) =>
    rule.groupName === from
      ? {
          ...rule,
          groupName: name,
          color: target?.color ?? rule.color,
          collapse: target?.collapse ?? rule.collapse,
          updatedAt: Date.now(),
        }
      : rule,
  );
}

export function findRuleConflicts(rules: RoutingRule[]): RuleConflict[] {
  const conflicts: RuleConflict[] = [];
  const matchOwners = new Map<string, RoutingRule>();
  const groupStyles = new Map<string, RoutingRule>();

  for (const rule of rules) {
    const key = matchKey(rule);
    const existingMatch = matchOwners.get(key);

    if (existingMatch) {
      conflicts.push({
        ruleId: rule.id,
        kind: "duplicate-match",
        detail: existingMatch.name,
      });
    } else if (rule.pattern.trim()) {
      matchOwners.set(key, rule);
    }

    const groupName = normalizeGroupName(rule.groupName);
    const existingStyle = groupStyles.get(groupName);

    if (
      existingStyle &&
      (existingStyle.color !== rule.color ||
        existingStyle.collapse !== rule.collapse)
    ) {
      conflicts.push({
        ruleId: rule.id,
        kind: "group-style",
        detail: groupName,
      });
    } else if (groupName) {
      groupStyles.set(groupName, rule);
    }
  }

  return conflicts;
}
