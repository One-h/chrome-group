import { ExternalLink, FolderInput, RefreshCw, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { translate } from "../shared/i18n";
import { getRules, getSettings, saveSettings } from "../shared/storage";
import type { ExtensionSettings, Locale, RuntimeStatus } from "../shared/types";

type ActionState = "idle" | "loading" | "done" | "error";

const fallbackStatus: RuntimeStatus = {
  enabled: true,
  ruleCount: 0,
};

function sendRuntimeMessage<T>(message: unknown): Promise<T | null> {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
    return Promise.resolve(null);
  }

  return chrome.runtime.sendMessage(message) as Promise<T>;
}

export function App() {
  const [settings, setSettings] = useState<ExtensionSettings | null>(null);
  const [status, setStatus] = useState<RuntimeStatus>(fallbackStatus);
  const [actionState, setActionState] = useState<ActionState>("idle");
  const locale = settings?.locale ?? "zh-CN";
  const t = (key: string, variables?: Record<string, string | number>) =>
    translate(locale, key, variables);

  async function refreshState() {
    try {
      const [nextSettings, rules] = await Promise.all([
        getSettings(),
        getRules(),
      ]);
      const response = await sendRuntimeMessage<{
        ok: boolean;
        status?: RuntimeStatus;
      }>({
        type: "GET_STATUS",
      });

      setSettings(nextSettings);
      setStatus(
        response?.status ?? {
          enabled: nextSettings.enabled,
          ruleCount: rules.length,
        },
      );
    } catch {
      setActionState("error");
    }
  }

  useEffect(() => {
    void refreshState();
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  async function toggleEnabled(enabled: boolean) {
    if (!settings) {
      return;
    }

    const nextSettings = { ...settings, enabled };
    setSettings(nextSettings);
    setStatus((current) => ({ ...current, enabled }));
    try {
      await saveSettings(nextSettings);
    } catch {
      setSettings(settings);
      setStatus((current) => ({ ...current, enabled: settings.enabled }));
      setActionState("error");
    }
  }

  async function changeLocale(locale: Locale) {
    if (!settings) return;
    const previousSettings = settings;
    const nextSettings = { ...settings, locale };
    setSettings(nextSettings);
    try {
      await saveSettings(nextSettings);
    } catch {
      setSettings(previousSettings);
      setActionState("error");
    }
  }

  async function routeWindowNow() {
    setActionState("loading");
    try {
      const response = await sendRuntimeMessage<{
        ok: boolean;
        status?: RuntimeStatus;
      }>({
        type: "ROUTE_CURRENT_WINDOW",
      });

      if (response?.ok) {
        setActionState("done");
        setStatus(response.status ?? status);
      } else {
        setActionState("error");
      }
    } catch {
      setActionState("error");
    }

    window.setTimeout(() => setActionState("idle"), 1800);
  }

  function openOptionsPage() {
    if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) {
      void chrome.runtime.openOptionsPage();
    }
  }

  return (
    <main className="popup-shell">
      <header className="popup-header">
        <div>
          <p className="eyebrow">Auto Tab Router</p>
          <h1>{t("tabGroups")}</h1>
        </div>
        <div className="popup-header-actions">
          <select
            aria-label={t("language")}
            className="popup-language"
            disabled={!settings}
            onChange={(event) =>
              void changeLocale(event.currentTarget.value as Locale)
            }
            value={locale}
          >
            <option value="zh-CN">{t("chinese")}</option>
            <option value="en">{t("english")}</option>
          </select>
          <FolderInput aria-hidden="true" size={24} />
        </div>
      </header>

      <section className="status-row">
        <label className="toggle-row">
          <input
            checked={settings?.enabled ?? status.enabled}
            onChange={(event) =>
              void toggleEnabled(event.currentTarget.checked)
            }
            type="checkbox"
          />
          <span>{t("enableAutoGrouping")}</span>
        </label>
        <span className="rule-count">
          {t("ruleCount", { count: status.ruleCount })}
        </span>
      </section>

      <div className="button-stack">
        <button
          className="primary-button"
          disabled={actionState === "loading"}
          onClick={() => void routeWindowNow()}
          type="button"
        >
          <RefreshCw size={16} />
          {actionState === "loading" ? t("organizing") : t("organizeWindow")}
        </button>
        <button
          className="secondary-button"
          onClick={openOptionsPage}
          type="button"
        >
          <Settings size={16} />
          {t("manageRules")}
          <ExternalLink size={14} />
        </button>
      </div>

      {actionState === "done" && (
        <p className="feedback success">{t("organizeDone")}</p>
      )}
      {actionState === "error" && (
        <p className="feedback error">{t("organizeFailed")}</p>
      )}
    </main>
  );
}
