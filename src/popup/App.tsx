import { ExternalLink, FolderInput, RefreshCw, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { getRules, getSettings, saveSettings } from "../shared/storage";
import type { ExtensionSettings, RuntimeStatus } from "../shared/types";

type ActionState = "idle" | "loading" | "done" | "error";

const fallbackStatus: RuntimeStatus = {
  enabled: true,
  ruleCount: 0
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

  useEffect(() => {
    void refreshState();
  }, []);

  async function refreshState() {
    const [nextSettings, rules] = await Promise.all([getSettings(), getRules()]);
    const response = await sendRuntimeMessage<{ ok: boolean; status?: RuntimeStatus }>({
      type: "GET_STATUS"
    });

    setSettings(nextSettings);
    setStatus(response?.status ?? { enabled: nextSettings.enabled, ruleCount: rules.length });
  }

  async function toggleEnabled(enabled: boolean) {
    if (!settings) {
      return;
    }

    const nextSettings = { ...settings, enabled };
    setSettings(nextSettings);
    setStatus((current) => ({ ...current, enabled }));
    await saveSettings(nextSettings);
  }

  async function routeWindowNow() {
    setActionState("loading");
    const response = await sendRuntimeMessage<{ ok: boolean; status?: RuntimeStatus }>({
      type: "ROUTE_CURRENT_WINDOW"
    });

    if (response?.ok) {
      setActionState("done");
      setStatus(response.status ?? status);
    } else {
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
          <h1>Tab groups</h1>
        </div>
        <FolderInput aria-hidden="true" size={24} />
      </header>

      <section className="status-row">
        <label className="toggle-row">
          <input
            checked={settings?.enabled ?? status.enabled}
            onChange={(event) => void toggleEnabled(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>启用自动分组</span>
        </label>
        <span className="rule-count">{status.ruleCount} rules</span>
      </section>

      <div className="button-stack">
        <button
          className="primary-button"
          disabled={actionState === "loading"}
          onClick={() => void routeWindowNow()}
          type="button"
        >
          <RefreshCw size={16} />
          {actionState === "loading" ? "整理中..." : "立即整理当前窗口"}
        </button>
        <button className="secondary-button" onClick={openOptionsPage} type="button">
          <Settings size={16} />
          管理规则
          <ExternalLink size={14} />
        </button>
      </div>

      {actionState === "done" && <p className="feedback success">当前窗口已整理。</p>}
      {actionState === "error" && <p className="feedback error">整理失败，请查看扩展日志。</p>}
    </main>
  );
}
