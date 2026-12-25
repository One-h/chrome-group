import {
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Globe2,
  Layers,
  Plus,
  RefreshCw,
  Settings2,
  PanelsTopLeft,
} from "lucide-react";
import { useEffect, useState } from "react";
import { matchRule } from "../background/rule-matcher";
import { ColorPicker } from "../shared/components/ColorPicker";
import { Switch } from "../shared/components/Switch";
import { getHostname } from "../shared/utils";
import { translator } from "../shared/i18n";
import { createBlankRule } from "../shared/import-export";
import { getGroupOptions } from "../shared/rules";
import { updateStorage, useStorage } from "../shared/useStorage";
import type { GroupColor, RuntimeMessage } from "../shared/types";

async function windowInfo() {
  const [tabs, groups] = await Promise.all([
    chrome.tabs.query({ currentWindow: true }),
    chrome.tabGroups.query({ windowId: chrome.windows.WINDOW_ID_CURRENT }),
  ]);
  return {
    tab: tabs.find((tab) => tab.active),
    groups: groups.map((g) => ({
      ...g,
      count: tabs.filter((tab) => tab.groupId === g.id).length,
    })),
  };
}
interface Counts {
  groupedCount: number;
  ungroupedCount: number;
  groupCount: number;
}
async function request(
  message: RuntimeMessage,
): Promise<{ ok: boolean } & Counts> {
  return chrome.runtime.sendMessage(message);
}

export function App() {
  const { state, failed, locale } = useStorage();
  const t = translator(locale);
  const [info, setInfo] = useState<Awaited<ReturnType<typeof windowInfo>>>();
  const [feedback, setFeedback] = useState("");
  const [running, setRunning] = useState<
    "current" | "all" | "groups" | "save"
  >();
  const [adding, setAdding] = useState(false);
  const [choice, setChoice] = useState("");
  const [name, setName] = useState("");
  const [color, setColor] = useState<GroupColor>("blue");
  useEffect(() => {
    if (!globalThis.chrome?.tabs) return;
    void windowInfo()
      .then(setInfo)
      .catch(() => setInfo(undefined));
  }, []);
  if (failed || !state)
    return <main>{t(failed ? "loadFailed" : "loading")}</main>;
  const { rules, settings } = state;
  const url = info?.tab?.url ?? "";
  const domain = /^https?:\/\//i.test(url) ? getHostname(url) : null;
  const matched = domain && matchRule(url, rules);
  const groups = getGroupOptions(rules);
  const target = choice || name.trim();
  const existing = groups.find((g) => g.name === target);
  const windowGroups = info?.groups ?? [];
  const busy = !!running;

  async function organize(all: boolean) {
    setFeedback("");
    setRunning(all ? "all" : "current");
    try {
      const response = await request({
        type: all ? "ROUTE_ALL_WINDOWS" : "ROUTE_CURRENT_WINDOW",
      });
      setFeedback(
        response.ok
          ? t("counts", {
              groupedCount: response.groupedCount,
              ungroupedCount: response.ungroupedCount,
              groupCount: response.groupCount,
            })
          : t("organizeFailed"),
      );
      setInfo(await windowInfo());
    } catch {
      setFeedback(t("organizeFailed"));
    } finally {
      setRunning(undefined);
    }
  }
  async function collapse(collapsed: boolean) {
    setRunning("groups");
    setFeedback("");
    try {
      for (const group of windowGroups)
        await chrome.tabGroups.update(group.id, { collapsed });
      setInfo(await windowInfo());
    } catch {
      setFeedback(t("organizeFailed"));
    } finally {
      setRunning(undefined);
    }
  }
  async function save() {
    const tabId = info?.tab?.id;
    if (!domain || tabId === undefined || !target) return;
    setRunning("save");
    setFeedback("");
    let saved = false;
    try {
      await updateStorage((s) => {
        const group = s.rules.find((r) => r.groupName === target);
        const next = {
          ...createBlankRule(),
          matchType: "domain" as const,
          name: domain,
          pattern: domain,
          groupName: target,
          color: group?.color ?? color,
          collapse: group?.collapse ?? false,
          order: s.rules.reduce((max, r) => Math.max(max, r.order), -1) + 1,
        };
        return { ...s, rules: [...s.rules, next] };
      });
      saved = true;
      setAdding(false);
      const result = await request({ type: "ROUTE_TAB", tabId });
      setFeedback(t(result.ok ? "savedRoute" : "savedOnly"));
      setInfo(await windowInfo());
    } catch {
      setFeedback(t(saved ? "savedOnly" : "saveFailed"));
    } finally {
      setRunning(undefined);
    }
  }
  return (
    <main className="stack">
      <header className="row">
        <img width={32} height={32} alt="" src="/icons/icon32.png" />
        <div>
          <h1>Auto Tab Router</h1>
          <small className={settings.enabled ? "active" : ""}>
            {t(settings.enabled ? "running" : "paused")} ·{" "}
            {t("ruleCount", { count: rules.length })}
          </small>
        </div>
        <Switch
          checked={settings.enabled}
          label={t("enableAutoGrouping")}
          onChange={(enabled) =>
            void updateStorage((s) => ({
              ...s,
              settings: { ...s.settings, enabled },
            })).catch(() => setFeedback(t("saveFailed")))
          }
        />
      </header>
      <section className="panel stack site">
        <div className="row">
          <Globe2 size={16} />
          {t("current")}
        </div>
        {!domain ? (
          <p>{t("unsupported")}</p>
        ) : (
          <>
            <strong>{domain}</strong>
            {matched ? (
              <div className="row hit">
                <Check size={16} />
                <small>{t("matched", { name: matched.name })}</small>
                <span className="badge" data-color={matched.color}>
                  {matched.groupName}
                </span>
              </div>
            ) : adding ? (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                {!!groups.length && (
                  <select
                    aria-label={t("chooseGroup")}
                    value={choice}
                    onChange={(e) => setChoice(e.target.value)}
                  >
                    {groups.map((group) => (
                      <option key={group.name} value={group.name}>
                        {group.name}
                      </option>
                    ))}
                    <option value="">{t("createNewGroup")}</option>
                  </select>
                )}
                {!choice && (
                  <>
                    <input
                      required
                      placeholder={t("newGroupName")}
                      aria-label={t("newGroupName")}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    {existing ? (
                      <small>{t("existingGroupHelp")}</small>
                    ) : (
                      <ColorPicker
                        locale={locale}
                        value={color}
                        onChange={setColor}
                      />
                    )}
                  </>
                )}
                <div className="row">
                  <button type="button" onClick={() => setAdding(false)}>
                    {t("cancel")}
                  </button>
                  <button className="primary" disabled={!target || busy}>
                    {t("saveRoute")}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <small>{t("noRule")}</small>
                <button
                  className="quick"
                  onClick={() => {
                    setChoice(groups[0]?.name ?? "");
                    setAdding(true);
                  }}
                >
                  <Plus size={16} />
                  {t("quickAdd")}
                </button>
              </>
            )}
          </>
        )}
      </section>
      <section className="window">
        <div className="row between">
          <h2 className="row">
            <Layers size={16} />
            {t("window")}
          </h2>
          <div className="row">
            {([true, false] as const).map((value) => {
              const label = t(value ? "collapseAll" : "expandAll");
              return (
                <button
                  className="icon"
                  key={label}
                  disabled={!windowGroups.length || busy}
                  aria-label={label}
                  title={label}
                  onClick={() => void collapse(value)}
                >
                  {value ? (
                    <ChevronsDownUp size={17} />
                  ) : (
                    <ChevronsUpDown size={17} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="row overview">
          {windowGroups.length ? (
            windowGroups.map((g) => (
              <span className="badge" key={g.id} data-color={g.color}>
                {g.title || t("unnamedGroup")} · {g.count}
              </span>
            ))
          ) : (
            <small>{t("noGroups")}</small>
          )}
        </div>
        <button
          className="primary organize"
          disabled={busy}
          onClick={() => void organize(false)}
        >
          <RefreshCw
            size={16}
            className={running === "current" ? "spin" : ""}
          />
          {t(running === "current" ? "organizing" : "organizeWindow")}
        </button>
        <div className="feedback" role="status">
          {feedback}
        </div>
        <div className="row between bottom">
          <button
            className="ghost"
            disabled={busy}
            onClick={() => void organize(true)}
          >
            {running === "all" ? (
              <RefreshCw className="spin" size={16} />
            ) : (
              <PanelsTopLeft size={16} />
            )}
            {t(running === "all" ? "organizing" : "allWindows")}
          </button>
          <button
            className="ghost"
            onClick={() => void chrome.runtime.openOptionsPage()}
          >
            <Settings2 size={16} />
            {t("manageRules")}
          </button>
        </div>
      </section>
    </main>
  );
}
