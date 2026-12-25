import { ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { MAX_DEBOUNCE_MS } from "../shared/constants";
import { translator } from "../shared/i18n";
import { Switch } from "../shared/components/Switch";
import type { ExtensionSettings, Locale } from "../shared/types";

const flags = {
  enabled: "enableAutoGrouping",
  ignorePinnedTabs: "ignorePinnedTabs",
  moveExistingGroupedTabs: "moveGroupedTabs",
  autoCollapseGroups: "alwaysCollapseGroups",
  ignoreInternalPages: "ignoreInternalPages",
  debugMode: "debugLogs",
} as const;

export function SettingsView({
  settings,
  change,
  clear,
  empty,
}: {
  settings: ExtensionSettings;
  change: (patch: Partial<ExtensionSettings>) => void;
  clear: () => void;
  empty: boolean;
}) {
  const t = translator(settings.locale);
  const [shortcut, setShortcut] = useState<string>();
  useEffect(() => {
    void globalThis.chrome?.commands
      ?.getAll()
      .then((commands) =>
        setShortcut(
          commands.find((c) => c.name === "organize-window")?.shortcut,
        ),
      );
  }, []);
  return (
    <div className="settings stack">
      <section className="panel">
        <h2>{t("appearance")}</h2>
        <label>
          {t("theme")}
          <select
            value={settings.theme}
            onChange={(e) =>
              change({ theme: e.target.value as ExtensionSettings["theme"] })
            }
          >
            {["system", "light", "dark"].map((key) => (
              <option key={key} value={key}>
                {t(key)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("language")}
          <select
            value={settings.locale}
            onChange={(e) => change({ locale: e.target.value as Locale })}
          >
            <option value="en">English</option>
            <option value="zh-CN">简体中文</option>
          </select>
        </label>
      </section>
      <section className="panel">
        <h2>{t("globalSettings")}</h2>
        {(Object.keys(flags) as Array<keyof typeof flags>).map((key) => (
          <div key={key}>
            {t(flags[key])}
            <Switch
              checked={settings[key]}
              label={t(flags[key])}
              onChange={(value) => change({ [key]: value })}
            />
          </div>
        ))}
        <label>
          {t("debounceDelay")}
          <input
            key={settings.debounceMs}
            type="number"
            min={0}
            max={MAX_DEBOUNCE_MS}
            defaultValue={settings.debounceMs}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const value = e.target.valueAsNumber;
              const debounceMs = Number.isFinite(value)
                ? Math.max(0, Math.min(MAX_DEBOUNCE_MS, value))
                : settings.debounceMs;
              e.target.value = String(debounceMs);
              if (settings.debounceMs !== debounceMs) change({ debounceMs });
            }}
          />
        </label>
      </section>
      <section className="panel">
        <h2>{t("shortcut")}</h2>
        <div>
          <span>
            {t("organizeWindow")} <kbd>{shortcut || t("unassigned")}</kbd>
          </span>
          <button
            onClick={() =>
              void chrome.tabs.create({ url: "chrome://extensions/shortcuts" })
            }
          >
            {t("shortcuts")}
            <ExternalLink size={15} />
          </button>
        </div>
      </section>
      <section className="panel">
        <h2 className="danger">{t("danger")}</h2>
        <div>
          {t("dangerHelp")}
          <button className="danger" disabled={empty} onClick={clear}>
            <Trash2 size={15} />
            {t("clearRules")}
          </button>
        </div>
      </section>
    </div>
  );
}
