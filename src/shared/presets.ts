import type { GroupColor, Locale, RoutingRule } from "./types";
import { createBlankRule } from "./import-export";
import { matchKey, normalizeRuleOrder } from "./rules";

interface Preset {
  name: Record<Locale, string>;
  color: GroupColor;
  sites: Record<string, string>;
}
export const presets: Preset[] = [
  {
    name: { en: "Dev", "zh-CN": "开发" },
    color: "blue",
    sites: {
      GitHub: "github.com",
      "GitHub Docs": "docs.github.com",
      "Google Cloud": "console.cloud.google.com",
      MDN: "developer.mozilla.org",
      "Stack Overflow": "stackoverflow.com",
    },
  },
  {
    name: { en: "AI tools", "zh-CN": "AI 工具" },
    color: "purple",
    sites: {
      ChatGPT: "chatgpt.com",
      OpenAI: "openai.com",
      Claude: "claude.ai",
      Gemini: "gemini.google.com",
    },
  },
  {
    name: { en: "Docs & office", "zh-CN": "文档办公" },
    color: "green",
    sites: {
      "Google Docs": "docs.google.com",
      "Google Drive": "drive.google.com",
      Notion: "notion.so",
      Office: "office.com",
    },
  },
  {
    name: { en: "Design & media", "zh-CN": "设计与媒体" },
    color: "orange",
    sites: {
      Figma: "figma.com",
      Canva: "canva.com",
      YouTube: "youtube.com",
      Unsplash: "unsplash.com",
    },
  },
];

export function addPresets(
  rules: RoutingRule[],
  packs: Preset[],
  locale: Locale,
) {
  const seen = new Set(rules.map(matchKey));
  const next = [...rules];
  let order = rules.reduce((max, r) => Math.max(max, r.order), -1);
  for (const pack of packs) {
    for (const [name, pattern] of Object.entries(pack.sites)) {
      const key = matchKey({ matchType: "domain_suffix", pattern });
      if (seen.has(key)) continue;
      seen.add(key);
      next.push({
        ...createBlankRule(),
        name,
        pattern,
        color: pack.color,
        groupName: pack.name[locale],
        order: ++order,
      });
    }
  }
  return normalizeRuleOrder(next);
}
