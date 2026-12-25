import { Actions } from "../shared/components/Actions";
import { Brand, Icon, SiteIcon } from "../shared/components/Icons";
import {
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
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
  const [tabs, groups, commands] = await Promise.all([
    chrome.tabs.query({ currentWindow: true }),
    chrome.tabGroups.query({ windowId: chrome.windows.WINDOW_ID_CURRENT }),
    chrome.commands.getAll().catch(() => []),
  ]);
  const byId = new Map(groups.map((group) => [group.id, group]));
  const ordered = new Map<
    number,
    chrome.tabGroups.TabGroup & { count: number }
  >();
  for (const tab of tabs) {
    const group = byId.get(tab.groupId);
    if (!group) continue;
    const entry = ordered.get(group.id);
    if (entry) entry.count++;
    else ordered.set(group.id, { ...group, count: 1 });
  }
  return {
    shortcut: commands.find((c) => c.name === "organize-window")?.shortcut,
    tab: tabs.find((tab) => tab.active),
    groups: [...ordered.values()],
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
  const [dismissed, setDismissed] = useState(false);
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
  async function save(groupName = target, groupColor = color) {
    const tabId = info?.tab?.id;
    if (!domain || tabId === undefined || !groupName || busy) return;
    setRunning("save");
    setFeedback("");
    let saved = false;
    try {
      await updateStorage((s) => {
        const group = s.rules.find((r) => r.groupName === groupName);
        const next = {
          ...createBlankRule(),
          matchType: "domain" as const,
          name: domain,
          pattern: domain,
          groupName,
          color: group?.color ?? groupColor,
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
  const shortcut = info?.shortcut;
  const keys = shortcut?.split(/\+|(?=[⌘⌥⇧⌃])|(?<=[⌘⌥⇧⌃])/).filter(Boolean);
  const canAdd = domain && !matched && !adding;
  return (
    <main>
      <header className="row between">
        <Brand />
        {!settings.enabled && <small>{t("paused")}</small>}
        <Actions
          label={t("actions")}
          trigger={<Icon name="settings" size={18} />}
        >
          <div className="row between">
            <small>
              {t(settings.enabled ? "running" : "paused")} ·{" "}
              {t("ruleCount", { count: rules.length })}
            </small>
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
          </div>
          {([true, false] as const).map((value) => {
            const label = t(value ? "collapseAll" : "expandAll");
            return (
              <button
                className="ghost"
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
                {label}
              </button>
            );
          })}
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
        </Actions>
      </header>
      <article>
        {!dismissed && (
          <div className="current">
            <div className="tab-edge">
              <div className="browser-tab row">
                {domain && <SiteIcon pattern={domain} />}
                <span className="host" title={domain ?? undefined}>
                  {domain || t("current")}
                </span>
                <button
                  className="icon"
                  aria-label={t("close")}
                  onClick={() => setDismissed(true)}
                >
                  <Icon name="close" size={13} />
                </button>
              </div>
            </div>
            <div className="prompt">
              {!domain ? (
                <p>{t("unsupported")}</p>
              ) : matched ? (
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
                <button
                  className="plain quick"
                  onClick={() => {
                    setChoice(groups[0]?.name ?? "");
                    setAdding(true);
                  }}
                >
                  <span>{t("noRule")}</span>
                  <b>{t("addToGroup")}</b>
                  <svg
                    aria-hidden="true"
                    className="swoop"
                    viewBox="0 0 64 48"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 4C64-4 46 38 27 25S60 6 53 43m-9-9 9 10 8-12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        )}
        <h2>{t("window")}</h2>
        <div className="row choices">
          {windowGroups.length ? (
            windowGroups.map((g) => {
              const title = g.title || t("unnamedGroup");
              const content = (
                <>
                  <i className="dot" />
                  <span>{title} ·</span>
                  <span className="count">{g.count}</span>
                </>
              );
              return canAdd && g.title?.trim() ? (
                <button
                  className="choice"
                  disabled={busy}
                  key={g.id}
                  data-color={g.color}
                  title={t("saveRoute")}
                  aria-label={t("addHere", { name: title }) + " · " + g.count}
                  onClick={() => void save(title.trim(), g.color)}
                >
                  {content}
                </button>
              ) : (
                <span className="choice" key={g.id} data-color={g.color}>
                  {content}
                </span>
              );
            })
          ) : (
            <small>{t("noGroups")}</small>
          )}
        </div>
        <div className="feedback" role="status">
          {feedback}
        </div>
      </article>
      <footer>
        <button
          className="plain organize"
          disabled={busy}
          onClick={() => void organize(false)}
        >
          {running === "current" ? (
            <RefreshCw size={16} className="spin" />
          ) : (
            <Icon name="window" size={16} />
          )}
          {t(running === "current" ? "organizing" : "groupWindow")}
          {keys?.length ? (
            <span className="keys row">
              {keys.map((key, i) => (
                <kbd key={i}>{key}</kbd>
              ))}
            </span>
          ) : null}
        </button>
      </footer>
    </main>
  );
}
