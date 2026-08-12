import type { RoutingRule } from "../shared/types";
import { getHostname, normalizeDomain } from "../shared/utils";
import { sortRulesForMatching } from "../shared/rules";

export function matchesRule(url: string, rule: RoutingRule): boolean {
  if (!rule.enabled || !rule.pattern.trim()) {
    return false;
  }

  const pattern = rule.pattern.trim();

  switch (rule.matchType) {
    case "domain": {
      const hostname = getHostname(url);
      return hostname === normalizeDomain(pattern);
    }
    case "domain_suffix": {
      const hostname = getHostname(url);
      const normalizedPattern = normalizeDomain(pattern);
      return (
        hostname === normalizedPattern ||
        Boolean(hostname?.endsWith(`.${normalizedPattern}`))
      );
    }
    case "url_contains":
      return url.includes(pattern);
    case "url_prefix":
      return url.startsWith(pattern);
    case "regex":
      try {
        return new RegExp(pattern).test(url);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

export function matchRule(
  url: string,
  rules: RoutingRule[],
  alreadySorted = false,
): RoutingRule | null {
  const candidates = alreadySorted ? rules : sortRulesForMatching(rules);
  return candidates.find((rule) => matchesRule(url, rule)) ?? null;
}
