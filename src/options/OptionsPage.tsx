import { Brand, Icon } from "../shared/components/Icons";
import { Actions } from "../shared/components/Actions";
import { Download, Upload, Layers, Check, Undo2, X } from "lucide-react";
import { useEffect, useState, useRef, useMemo } from "react";
import { matchRule } from "../background/rule-matcher";
import {
  createBlankRule,
  exportRulesPayload,
  parseImportPayload,
} from "../shared/import-export";
import {
  restoreRules,
  applyGroupStyle,
  findRuleConflicts,
  getGroupOptions,
  sortRulesForMatching,
} from "../shared/rules";
import { translator, errorLabel, matchTypeLabel } from "../shared/i18n";
import { useStorage, updateStorage } from "../shared/useStorage";
import type { RoutingRule, StorageSchema } from "../shared/types";
import { addPresets, presets } from "../shared/presets";
import { ConfirmDialog, Dialog } from "./ConfirmDialog";
import { SettingsView } from "./SettingsView";
import { RuleDrawer } from "./RuleDrawer";
import { RuleGroupCard } from "./RuleGroupCard";

interface Toast {
  message: string;
  undo?: RoutingRule[];
  error?: boolean;
}
const themeIcons = { light: "sun", dark: "moon", system: "system" } as const;
const emptyRules: RoutingRule[] = [];
export function OptionsPage() {
  const { state, failed, locale } = useStorage();
  const t = translator(locale);
  const rules = state?.rules ?? emptyRules;
  const [general, setGeneral] = useState(false);
  const [editor, setEditor] = useState<RoutingRule>();
  const [dialog, setDialog] = useState<"clear" | "presets">();
  const [selected, setSelected] = useState<number[]>([]);
  const [toast, setToast] = useState<Toast>();
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(query.trim()) ? query.trim() : "";
  useEffect(() => {
    function focusSearch(e: KeyboardEvent) {
      if (
        e.key !== "/" ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        document.querySelector("dialog[open]") ||
        !search.current
      )
        return;
      e.preventDefault();
      search.current.focus();
    }
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);
  const file = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => getGroupOptions(rules), [rules]);
  const conflicts = useMemo(
    () => new Map(findRuleConflicts(rules).map((c) => [c.ruleId, c])),
    [rules],
  );
  const { visible, enabled, count } = useMemo(() => {
    const visible = new Map<string, RoutingRule[]>();
    const enabled = new Map<string, number>();
    const term = url ? "" : query.trim().toLocaleLowerCase();
    let count = 0;
    for (const r of sortRulesForMatching(rules)) {
      if (r.enabled)
        enabled.set(r.groupName, (enabled.get(r.groupName) ?? 0) + 1);
      if (
        term &&
        ![
          r.name,
          r.pattern,
          r.groupName,
          r.matchType,
          matchTypeLabel(locale, r.matchType),
        ].some((v) => v.toLocaleLowerCase().includes(term))
      )
        continue;
      const list = visible.get(r.groupName) ?? [];
      list.push(r);
      visible.set(r.groupName, list);
      count++;
    }
    return { visible, enabled, count };
  }, [query, rules, locale, url]);
  const match = url ? matchRule(url, rules) : null;
  useEffect(() => {
    document.title = translator(locale)("optionsTitle");
  }, [locale]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(undefined),
      toast.undo ? 8000 : 2600,
    );
    return () => clearTimeout(timer);
  }, [toast]);

  async function write(
    change: (s: StorageSchema) => StorageSchema,
    result: () => Toast,
  ) {
    try {
      await updateStorage(change);
      setToast(result());
      return true;
    } catch (error) {
      setToast({
        message: errorLabel(locale, error, "saveFailed"),
        error: true,
      });
      return false;
    }
  }
  function update(
    change: (rules: RoutingRule[]) => RoutingRule[],
    result = () => ({ message: t("rulesSaved") }),
  ) {
    return write((s) => ({ ...s, rules: change(s.rules) }), result);
  }
  function remove(rule?: RoutingRule) {
    let undo: RoutingRule[] = [];
    void update(
      (current) => {
        undo = current.filter((r) => !rule || r.id === rule.id);
        return rule ? current.filter((r) => r.id !== rule.id) : [];
      },
      () => ({
        message: rule
          ? t("ruleDeleted")
          : t("rulesCleared", { count: undo.length }),
        undo,
      }),
    );
    setDialog(undefined);
  }
  function move(id: string, dir: 1 | -1) {
    void update(
      (current) => {
        const ordered = [...current].sort((a, b) => a.order - b.order);
        const i = ordered.findIndex((r) => r.id === id);
        if (i < 0 || !ordered[i + dir]) return current;
        [ordered[i], ordered[i + dir]] = [ordered[i + dir], ordered[i]];
        return ordered.map((r, order) => ({ ...r, order }));
      },
      () => ({ message: t("orderUpdated") }),
    );
  }
  function exportRules() {
    if (!state) return;
    const payload = exportRulesPayload(rules, state.settings);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
    link.download = "auto-tab-router-rules.json";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  async function importRules(input: HTMLInputElement) {
    const source = input.files?.[0];
    if (!source) return;
    input.value = "";
    try {
      const data = parseImportPayload(await source.text());
      const replace = data.mode === "replace";
      await write(
        (s) => ({
          rules: replace ? data.rules : [...s.rules, ...data.rules],
          settings: { ...s.settings, ...data.settings },
        }),
        () => ({
          message: t(replace ? "importReplaced" : "importAdded", {
            count: data.rules.length,
          }),
        }),
      );
    } catch (error) {
      setToast({
        error: true,
        message: errorLabel(locale, error, "importFailed"),
      });
    }
  }
  async function add() {
    let added = 0;
    if (
      await update(
        (current) => {
          const next = addPresets(
            current,
            presets.filter((_, i) => selected.includes(i)),
            locale,
          );
          added = next.length - current.length;
          return next;
        },
        () => ({ message: t("added", { count: added }) }),
      )
    ) {
      setQuery("");
      setGeneral(false);
      setDialog(undefined);
    }
  }
  if (failed || !state)
    return <main>{t(failed ? "loadFailed" : "loading")}</main>;
  const openPresets = () => {
    setSelected([]);
    setDialog("presets");
  };
  const create = (
    <button className="primary" onClick={() => setEditor(createBlankRule())}>
      <Icon name="plus" />
      {t("newRule")}
    </button>
  );
  const theme = state.settings.theme;
  const stats = t("ruleStats", {
    groups: visible.size,
    visible: count,
    total: count === rules.length ? "" : t("ofTotal", { count: rules.length }),
  });
  return (
    <>
      <header className="bar">
        <Brand />
        <nav className="row">
          <button aria-pressed={!general} onClick={() => setGeneral(false)}>
            {t("rules")}
          </button>
          <button onClick={openPresets}>{t("presets")}</button>
          <button aria-pressed={general} onClick={() => setGeneral(true)}>
            {t("general")}
          </button>
        </nav>
        <div className="row tools">
          <input
            hidden
            ref={file}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void importRules(e.currentTarget)}
          />
          <Actions
            className="plain transfer"
            label={t("transfer")}
            trigger={
              <>
                <Icon name="sync" />
                {t("transfer")}
              </>
            }
          >
            <button onClick={() => file.current?.click()}>
              <Upload size={16} />
              {t("importRules")}
            </button>
            <button onClick={exportRules}>
              <Download size={16} />
              {t("exportRules")}
            </button>
          </Actions>
          <Actions
            className="theme"
            label={t("theme") + " · " + t(theme)}
            trigger={<Icon name={themeIcons[theme]} />}
          >
            {(["system", "light", "dark"] as const).map((value) => (
              <button
                key={value}
                aria-pressed={theme === value}
                onClick={() =>
                  void write(
                    (s) => ({
                      ...s,
                      settings: { ...s.settings, theme: value },
                    }),
                    () => ({ message: t("settingsSaved") }),
                  )
                }
              >
                <Icon name={themeIcons[value]} />
                {t(value)}
              </button>
            ))}
          </Actions>
        </div>
      </header>
      <main className="wrap stack">
        {general ? (
          <SettingsView
            settings={state.settings}
            empty={!rules.length}
            clear={() => setDialog("clear")}
            change={(patch) =>
              void write(
                (s) => ({ ...s, settings: { ...s.settings, ...patch } }),
                () => ({
                  message: translator(patch.locale ?? locale)("settingsSaved"),
                }),
              )
            }
          />
        ) : (
          <>
            <div className="row heading">
              <h1 title={stats}>{t("routingRules")}</h1>
              {!!rules.length && (
                <>
                  <label className="search row">
                    <Icon name="search" size={18} />
                    <input
                      type="search"
                      ref={search}
                      aria-keyshortcuts="/"
                      aria-label={t("searchTest")}
                      placeholder={t("searchTest")}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    <kbd>/</kbd>
                  </label>
                  {create}
                </>
              )}
            </div>
            {query.trim() && (
              <small role="status">
                {url
                  ? match
                    ? t("matchedRule", {
                        name: match.name,
                        group: match.groupName,
                      })
                    : t("noMatch")
                  : stats}
              </small>
            )}
            {!!conflicts.size && (
              <small className="danger">
                {t("conflictSummary", { count: conflicts.size })}
              </small>
            )}
            {groups.map((group) => {
              const list = visible.get(group.name);
              return (
                list && (
                  <RuleGroupCard
                    key={group.name}
                    {...{
                      group,
                      groups,
                      locale,
                      conflicts,
                      move,
                      remove,
                      update,
                    }}
                    enabled={enabled.get(group.name) ?? 0}
                    rules={list}
                    editingId={editor?.id}
                    edit={setEditor}
                  />
                )
              );
            })}
            {!count && (
              <section className="empty panel stack">
                <Layers size={32} />
                <h2>{t(rules.length ? "noResults" : "noRules")}</h2>
                {rules.length ? (
                  <button onClick={() => setQuery("")}>
                    {t("clearSearch")}
                  </button>
                ) : (
                  <>
                    <p>{t("emptyHint")}</p>
                    <div className="row">
                      <button onClick={openPresets}>{t("presets")}</button>
                      {create}
                    </div>
                  </>
                )}
              </section>
            )}
          </>
        )}
      </main>
      {editor && (
        <RuleDrawer
          locale={locale}
          groups={groups}
          initial={editor}
          existing={rules.some((r) => r.id === editor.id)}
          onClose={() => setEditor(undefined)}
          save={(rule) =>
            update((current) => {
              const exists = current.some((r) => r.id === rule.id);
              const next = exists
                ? current.map((r) => (r.id === rule.id ? rule : r))
                : [
                    ...current,
                    {
                      ...rule,
                      order:
                        current.reduce((max, r) => Math.max(max, r.order), -1) +
                        1,
                    },
                  ];
              return applyGroupStyle(next, rule);
            })
          }
        />
      )}
      {dialog === "clear" && (
        <ConfirmDialog
          locale={locale}
          title={t("clearRules")}
          onClose={() => setDialog(undefined)}
          onConfirm={() => remove()}
        >
          {t("confirmClearRules", { count: rules.length })}
        </ConfirmDialog>
      )}
      {dialog === "presets" && (
        <Dialog
          title={t("presets")}
          locale={locale}
          onClose={() => setDialog(undefined)}
        >
          <div className="stack">
            <small>{t("presetsHint")}</small>
            {presets.map((p, i) => (
              <button
                className="pack"
                data-color={p.color}
                key={i}
                aria-pressed={selected.includes(i)}
                onClick={() =>
                  setSelected((prev) =>
                    prev.includes(i)
                      ? prev.filter((id) => id !== i)
                      : [...prev, i],
                  )
                }
              >
                <span className="badge">{p.name[locale]}</span>
                <small>{Object.keys(p.sites).join(" · ")}</small>
                {selected.includes(i) && <Check size={18} />}
              </button>
            ))}
            <button
              className="primary"
              disabled={!selected.length}
              onClick={() => void add()}
            >
              {t("add")}
            </button>
          </div>
        </Dialog>
      )}
      {toast && (
        <div className="toast row" role={toast.error ? "alert" : "status"}>
          {toast.message}
          {toast.undo && (
            <button
              onClick={() =>
                void update(
                  (current) => restoreRules(current, toast.undo ?? []),
                  () => ({ message: t("rulesRestored") }),
                )
              }
            >
              <Undo2 size={15} />
              {t("undo")}
            </button>
          )}
          <button
            className="icon"
            aria-label={t("close")}
            onClick={() => setToast(undefined)}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
