import { INTERNAL_URL_PREFIXES } from "./constants";

export function createId(prefix = "rule"): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

export function normalizeDomain(value: string): string {
  return value.trim().toLowerCase().replace(/\.$/, "");
}

export function getHostname(url: string): string | null {
  try {
    return normalizeDomain(new URL(url).hostname);
  } catch {
    return null;
  }
}

export function shouldIgnoreUrl(url: string): boolean {
  const normalizedUrl = url.trim().toLowerCase();
  return INTERNAL_URL_PREFIXES.some((prefix) =>
    normalizedUrl.startsWith(prefix),
  );
}

export function safeNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
