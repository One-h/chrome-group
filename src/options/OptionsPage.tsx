import {
  Check,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  FileInput,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  GROUP_COLORS,
  MATCH_TYPES,
  MAX_DEBOUNCE_MS,
} from "../shared/constants";
import {
  createBlankRule,
  exportRulesPayload,
  parseImportPayload,
  validateRule,
} from "../shared/import-export";
import {
  getStorageState,
  saveRules,
  saveSettings,
  saveStorageState,
} from "../shared/storage";
import type {
  ExtensionSettings,
  GroupColor,
  MatchType,
  RoutingRule,
} from "../shared/types";
import {
  applyGroupStyle,
  findRuleConflicts,
  getGroupOptions,
  sortRulesForMatching,
} from "../shared/rules";
import type { GroupOption } from "../shared/rules";
import { matchRule } from "../background/rule-matcher";
import {
  colorLabel,
  conflictLabel,
  errorLabel,
  matchTypeLabel,
  translate,
} from "../shared/i18n";
import type { Locale } from "../shared/types";

type SaveState = "idle" | "saving" | "saved" | "error";

interface RuleGroup {
  groupName: string;
  enabledCount: number;
  rules: RoutingRule[];
}

interface UndoState {
  kind: "delete" | "clear";
  rules: RoutingRule[];
}

function cloneRule(rule: RoutingRule): RoutingRule {
  return { ...rule };
}

function groupRulesByName(rules: RoutingRule[], locale: Locale): RuleGroup[] {
  const groups = new Map<string, RoutingRule[]>();

  for (const rule of rules) {
    const groupName =
      rule.groupName.trim() || translate(locale, "unnamedGroup");
    groups.set(groupName, [...(groups.get(groupName) ?? []), rule]);
  }

  return Array.from(groups, ([groupName, groupedRules]) => ({
    groupName,
    enabledCount: groupedRules.filter((rule) => rule.enabled).length,
    rules: sortRulesForMatching(groupedRules),
  })).sort((left, right) =>
    left.groupName.localeCompare(right.groupName, locale),
  );
}

export function OptionsPage() {
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [settings, setSettings] = useState<ExtensionSettings | null>(null);
  const [editingRule, setEditingRule] = useState<RoutingRule | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [message, setMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rulesRef = useRef<RoutingRule[]>([]);
  const settingsRef = useRef<ExtensionSettings | null>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const saveTimerRef = useRef<number | null>(null);
  const saveOperationRef = useRef(0);

  const locale = settings?.locale ?? "zh-CN";
  const t = (key: string, variables?: Record<string, string | number>) =>
    translate(locale, key, variables);
  const validationError = useMemo(() => {
    const error = editingRule ? validateRule(editingRule) : null;
    return error ? translate(locale, error) : null;
  }, [editingRule, locale]);
  const conflicts = useMemo(() => findRuleConflicts(rules), [rules]);
  const groupOptions = useMemo(() => getGroupOptions(rules), [rules]);
  const filteredRules = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return rules;
    return rules.filter((rule) =>
      [rule.name, rule.pattern, rule.groupName, rule.matchType].some((value) =>
        value.toLocaleLowerCase().includes(query),
      ),
    );
  }, [rules, searchQuery]);
  const groupedRules = useMemo(
    () => groupRulesByName(filteredRules, locale),
    [filteredRules, locale],
  );
  const previewRule = useMemo(
    () => (previewUrl.trim() ? matchRule(previewUrl.trim(), rules) : null),
    [previewUrl, rules],
  );

  function getRuleConflictLabel(ruleId: string): string | undefined {
    const conflict = conflicts.find((item) => item.ruleId === ruleId);
    return conflict ? conflictLabel(locale, conflict) : undefined;
  }

  async function loadState() {
    const state = await getStorageState();
    rulesRef.current = state.rules;
    settingsRef.current = state.settings;
    setRules(state.rules);
    setSettings(state.settings);
  }

  useEffect(() => {
    void loadState().catch((error) => {
      setSaveState("error");
      setMessage(errorLabel("zh-CN", error, "loadFailed"));
    });
    return () => {
      if (saveTimerRef.current !== null)
        window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translate(locale, "optionsTitle");
  }, [locale]);

  function showSavedMessage(successMessage: string) {
    if (saveTimerRef.current !== null)
      window.clearTimeout(saveTimerRef.current);
    setSaveState("saved");
    setMessage(successMessage);
    saveTimerRef.current = window.setTimeout(() => setSaveState("idle"), 1400);
  }

  async function persistRules(
    update: RoutingRule[] | ((current: RoutingRule[]) => RoutingRule[]),
    successMessage = t("rulesSaved"),
  ): Promise<boolean> {
    const previousRules = rulesRef.current;
    const nextRules =
      typeof update === "function" ? update(previousRules) : update;
    const operationId = ++saveOperationRef.current;
    rulesRef.current = nextRules;
    setRules(nextRules);
    if (saveTimerRef.current !== null)
      window.clearTimeout(saveTimerRef.current);
    setSaveState("saving");

    try {
      const write = writeQueueRef.current.then(() => saveRules(nextRules));
      writeQueueRef.current = write.catch(() => undefined);
      await write;
      if (operationId === saveOperationRef.current)
        showSavedMessage(successMessage);
      return true;
    } catch (error) {
      try {
        await writeQueueRef.current;
        const storedRules = await getStorageState().then(
          (state) => state.rules,
        );
        rulesRef.current = storedRules;
        setRules(storedRules);
      } catch {
        if (rulesRef.current === nextRules) {
          rulesRef.current = previousRules;
          setRules(previousRules);
        }
      }
      if (operationId === saveOperationRef.current) {
        setSaveState("error");
        setMessage(errorLabel(locale, error, "saveFailed"));
      }
      return false;
    }
  }

  async function persistSettings(
    nextSettings: ExtensionSettings,
  ): Promise<boolean> {
    const previousSettings = settingsRef.current;
    const operationId = ++saveOperationRef.current;
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    if (saveTimerRef.current !== null)
      window.clearTimeout(saveTimerRef.current);
    setSaveState("saving");

    try {
      const write = writeQueueRef.current.then(() =>
        saveSettings(nextSettings),
      );
      writeQueueRef.current = write.catch(() => undefined);
      await write;
      if (operationId === saveOperationRef.current)
        showSavedMessage(t("settingsSaved"));
      return true;
    } catch (error) {
      try {
        await writeQueueRef.current;
        const storedSettings = await getStorageState().then(
          (state) => state.settings,
        );
        settingsRef.current = storedSettings ?? previousSettings;
        setSettings(storedSettings ?? previousSettings);
      } catch {
        if (settingsRef.current === nextSettings) {
          settingsRef.current = previousSettings;
          setSettings(previousSettings);
        }
      }
      if (operationId === saveOperationRef.current) {
        setSaveState("error");
        setMessage(errorLabel(locale, error, "saveFailed"));
      }
      return false;
    }
  }

  function startNewRule() {
    const nextOrder =
      Math.max(-1, ...rulesRef.current.map((rule) => rule.order)) + 1;
    setEditingRule({ ...createBlankRule(), order: nextOrder });
  }

  function updateEditingRule<K extends keyof RoutingRule>(
    key: K,
    value: RoutingRule[K],
  ) {
    setEditingRule((rule) =>
      rule ? { ...rule, [key]: value, updatedAt: Date.now() } : rule,
    );
  }

  async function saveEditingRule() {
    if (!editingRule || validationError) {
      return;
    }

    const saved = await persistRules((current) => {
      const nextRules = current.some((rule) => rule.id === editingRule.id)
        ? current.map((rule) =>
            rule.id === editingRule.id ? editingRule : rule,
          )
        : [...current, editingRule];
      return applyGroupStyle(nextRules, editingRule);
    });

    if (saved) setEditingRule(null);
  }

  async function deleteRule(ruleId: string) {
    const deletedRule =
      rulesRef.current.find((rule) => rule.id === ruleId) ?? null;
    const saved = await persistRules(
      (current) => current.filter((rule) => rule.id !== ruleId),
      t("ruleDeleted"),
    );
    if (saved && deletedRule)
      setUndoState({ kind: "delete", rules: [deletedRule] });

    if (editingRule?.id === ruleId) {
      setEditingRule(null);
    }
  }

  async function toggleRule(rule: RoutingRule, enabled: boolean) {
    await persistRules(
      (current) =>
        current.map((item) =>
          item.id === rule.id
            ? { ...item, enabled, updatedAt: Date.now() }
            : item,
        ),
      enabled ? t("ruleEnabled") : t("ruleDisabled"),
    );
  }

  async function undoRemove() {
    if (!undoState) return;
    if (
      await persistRules(
        (current) => [...current, ...undoState.rules],
        t("rulesRestored"),
      )
    ) {
      setUndoState(null);
    }
  }

  async function clearRules() {
    const currentRules = rulesRef.current;
    if (currentRules.length === 0) return;
    if (!window.confirm(t("confirmClearRules", { count: currentRules.length })))
      return;

    const saved = await persistRules(
      [],
      t("rulesCleared", { count: currentRules.length }),
    );
    if (saved) {
      setUndoState({ kind: "clear", rules: currentRules });
      setEditingRule(null);
    }
  }

  async function moveRule(ruleId: string, direction: -1 | 1) {
    await persistRules((current) => {
      const ordered = [...current].sort((a, b) => a.order - b.order);
      const index = ordered.findIndex((rule) => rule.id === ruleId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= ordered.length) return current;
      [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
      return ordered.map((rule, order) => ({ ...rule, order }));
    }, t("orderUpdated"));
  }

  function exportRules() {
    if (!settings) {
      return;
    }

    const payload = exportRulesPayload(rules, settings);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "auto-tab-router-rules.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importRules(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];

    if (!file || !settings) {
      return;
    }

    try {
      const imported = parseImportPayload(await file.text());
      const previousRules = rulesRef.current;
      const previousSettings = settingsRef.current ?? settings;
      const nextRules =
        imported.mode === "replace"
          ? imported.rules
          : [...previousRules, ...imported.rules];
      const nextSettings = { ...previousSettings, ...imported.settings };
      const operationId = ++saveOperationRef.current;
      rulesRef.current = nextRules;
      settingsRef.current = nextSettings;
      setRules(nextRules);
      setSettings(nextSettings);
      setSaveState("saving");

      const write = writeQueueRef.current.then(() =>
        saveStorageState({ rules: nextRules, settings: nextSettings }),
      );
      writeQueueRef.current = write.catch(() => undefined);

      try {
        await write;
        if (operationId === saveOperationRef.current) {
          showSavedMessage(
            imported.mode === "replace"
              ? t("importReplaced", { count: imported.rules.length })
              : t("importAdded", { count: imported.rules.length }),
          );
        }
      } catch (error) {
        rulesRef.current = previousRules;
        settingsRef.current = previousSettings;
        setRules(previousRules);
        setSettings(previousSettings);
        throw error;
      }
    } catch (error) {
      setSaveState("error");
      setMessage(errorLabel(locale, error, "importFailed"));
    } finally {
      event.currentTarget.value = "";
    }
  }

  if (!settings) {
    return <main className="page-shell">{message || t("loading")}</main>;
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">{t("chromeExtension")}</p>
          <h1>Auto Tab Router</h1>
        </div>
        <div className="header-actions">
          <label className="language-field">
            <span>{t("language")}</span>
            <select
              aria-label={t("language")}
              onChange={(event) =>
                void persistSettings({
                  ...(settingsRef.current ?? settings),
                  locale: event.currentTarget.value as Locale,
                })
              }
              value={locale}
            >
              <option value="zh-CN">{t("chinese")}</option>
              <option value="en">{t("english")}</option>
            </select>
          </label>
          <input
            accept="application/json"
            className="hidden-input"
            onChange={(event) => void importRules(event)}
            ref={fileInputRef}
            type="file"
          />
          <button
            className="secondary-button"
            onClick={() => fileInputRef.current?.click()}
            type="button"
          >
            <FileInput size={16} />
            {t("importRules")}
          </button>
          <button
            className="secondary-button"
            onClick={exportRules}
            type="button"
          >
            <Download size={16} />
            {t("exportRules")}
          </button>
          <button
            className="primary-button"
            onClick={startNewRule}
            type="button"
          >
            <Plus size={16} />
            {t("newRule")}
          </button>
          <button
            className="danger-button"
            disabled={rules.length === 0}
            onClick={() => void clearRules()}
            type="button"
          >
            <Trash2 size={16} />
            {t("clearRules")}
          </button>
        </div>
      </header>

      <section className="settings-grid" aria-label={t("globalSettings")}>
        <ToggleField
          checked={settings.enabled}
          label={t("enableExtension")}
          onChange={(value) =>
            void persistSettings({
              ...(settingsRef.current ?? settings),
              enabled: value,
            })
          }
        />
        <ToggleField
          checked={settings.ignorePinnedTabs}
          label={t("ignorePinnedTabs")}
          onChange={(value) =>
            void persistSettings({
              ...(settingsRef.current ?? settings),
              ignorePinnedTabs: value,
            })
          }
        />
        <ToggleField
          checked={settings.moveExistingGroupedTabs}
          label={t("moveGroupedTabs")}
          onChange={(value) =>
            void persistSettings({
              ...(settingsRef.current ?? settings),
              moveExistingGroupedTabs: value,
            })
          }
        />
        <ToggleField
          checked={settings.autoCollapseGroups}
          label={t("alwaysCollapseGroups")}
          onChange={(value) =>
            void persistSettings({
              ...(settingsRef.current ?? settings),
              autoCollapseGroups: value,
            })
          }
        />
        <ToggleField
          checked={settings.debugMode}
          label={t("debugLogs")}
          onChange={(value) =>
            void persistSettings({
              ...(settingsRef.current ?? settings),
              debugMode: value,
            })
          }
        />
        <ToggleField
          checked={settings.ignoreInternalPages}
          label={t("ignoreInternalPages")}
          onChange={(value) =>
            void persistSettings({
              ...(settingsRef.current ?? settings),
              ignoreInternalPages: value,
            })
          }
        />
        <label className="number-field">
          <span>{t("debounceDelay")}</span>
          <input
            min={0}
            max={MAX_DEBOUNCE_MS}
            onChange={(event) => {
              const nextSettings = {
                ...(settingsRef.current ?? settings),
                debounceMs: Number(event.currentTarget.value),
              };
              settingsRef.current = nextSettings;
              setSettings(nextSettings);
            }}
            onBlur={() => void persistSettings(settingsRef.current ?? settings)}
            step={50}
            type="number"
            value={settings.debounceMs}
          />
        </label>
      </section>

      {message && (
        <p className={`toast ${saveState === "error" ? "toast-error" : ""}`}>
          {saveState === "saved" && <Check size={15} />}
          {message}
        </p>
      )}

      <section className="tools-panel" aria-label={t("ruleList")}>
        <label className="search-field">
          <Search size={16} />
          <input
            onChange={(event) => setSearchQuery(event.currentTarget.value)}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={searchQuery}
          />
        </label>
        <label className="preview-field">
          <span>{t("testUrl")}</span>
          <input
            onChange={(event) => setPreviewUrl(event.currentTarget.value)}
            placeholder="https://example.com/path"
            type="url"
            value={previewUrl}
          />
          <strong>
            {previewUrl
              ? previewRule
                ? t("matchedRule", {
                    name: previewRule.name,
                    group: previewRule.groupName,
                  })
                : t("noMatch")
              : ""}
          </strong>
        </label>
      </section>

      {conflicts.length > 0 && (
        <p className="conflict-summary">
          <AlertTriangle size={16} />
          {t("conflictSummary", { count: conflicts.length })}
        </p>
      )}

      {undoState && (
        <button
          className="undo-button"
          onClick={() => void undoRemove()}
          type="button"
        >
          <Undo2 size={15} />
          {undoState.kind === "delete"
            ? t("undoDelete", { name: undoState.rules[0]?.name ?? "" })
            : t("undoClear", { count: undoState.rules.length })}
        </button>
      )}

      <section className="content-layout">
        <div className="rules-panel">
          <div className="section-header">
            <h2>{t("ruleList")}</h2>
            <span>
              {t("ruleStats", {
                groups: groupedRules.length,
                visible: filteredRules.length,
                total:
                  filteredRules.length !== rules.length
                    ? t("ofTotal", { count: rules.length })
                    : "",
              })}
            </span>
          </div>
          <div className="grouped-rules">
            {groupedRules.map((group) => (
              <section className="rule-group" key={group.groupName}>
                <header className="rule-group-header">
                  <div>
                    <h3>{group.groupName}</h3>
                    <span>
                      {t("groupStats", {
                        enabled: group.enabledCount,
                        total: group.rules.length,
                      })}
                    </span>
                  </div>
                  <div
                    className="group-colors"
                    aria-label={`${group.groupName} ${t("color")}`}
                  >
                    {Array.from(
                      new Set(group.rules.map((rule) => rule.color)),
                    ).map((color) => (
                      <span
                        aria-label={colorLabel(locale, color)}
                        className={`group-color-dot color-${color}`}
                        key={color}
                        title={colorLabel(locale, color)}
                      />
                    ))}
                  </div>
                </header>
                <div className="table-wrap">
                  <table className="rule-table">
                    <colgroup>
                      <col className="rule-col-enabled" />
                      <col className="rule-col-name" />
                      <col className="rule-col-match" />
                      <col className="rule-col-pattern" />
                      <col className="rule-col-color" />
                      <col className="rule-col-priority" />
                      <col className="rule-col-actions" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>{t("enabled")}</th>
                        <th>{t("ruleName")}</th>
                        <th>{t("matchType")}</th>
                        <th>{t("pattern")}</th>
                        <th>{t("color")}</th>
                        <th>{t("priority")}</th>
                        <th>{t("actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.rules.map((rule) => (
                        <tr key={rule.id}>
                          <td>
                            <input
                              checked={rule.enabled}
                              onChange={(event) =>
                                void toggleRule(
                                  rule,
                                  event.currentTarget.checked,
                                )
                              }
                              type="checkbox"
                            />
                          </td>
                          <td>
                            <span className="rule-name">
                              {rule.name}
                              {conflicts.some(
                                (conflict) => conflict.ruleId === rule.id,
                              ) && (
                                <AlertTriangle
                                  aria-label={getRuleConflictLabel(rule.id)}
                                  className="conflict-icon"
                                  size={14}
                                />
                              )}
                            </span>
                          </td>
                          <td>{matchTypeLabel(locale, rule.matchType)}</td>
                          <td className="mono-cell">{rule.pattern}</td>
                          <td>
                            <span className={`color-chip color-${rule.color}`}>
                              {colorLabel(locale, rule.color)}
                            </span>
                          </td>
                          <td>{rule.priority}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                aria-label={t("moveUp", { name: rule.name })}
                                className="icon-button"
                                onClick={() => void moveRule(rule.id, -1)}
                                title={t("earlierMatch")}
                                type="button"
                              >
                                <ArrowUp size={14} />
                              </button>
                              <button
                                aria-label={t("moveDown", { name: rule.name })}
                                className="icon-button"
                                onClick={() => void moveRule(rule.id, 1)}
                                title={t("laterMatch")}
                                type="button"
                              >
                                <ArrowDown size={14} />
                              </button>
                              <button
                                aria-label={t("edit", { name: rule.name })}
                                className="icon-button"
                                onClick={() => setEditingRule(cloneRule(rule))}
                                type="button"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                aria-label={t("delete", { name: rule.name })}
                                className="icon-button danger"
                                onClick={() => void deleteRule(rule.id)}
                                type="button"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
            {groupedRules.length === 0 && (
              <div className="empty-rules">
                <p>{t("noRules")}</p>
              </div>
            )}
          </div>
        </div>

        <aside className="editor-panel">
          <div className="section-header">
            <h2>{editingRule ? t("editRule") : t("ruleDetails")}</h2>
          </div>
          {editingRule ? (
            <RuleEditor
              key={editingRule.id}
              groupOptions={groupOptions}
              rule={editingRule}
              validationError={validationError}
              onCancel={() => setEditingRule(null)}
              onSave={() => void saveEditingRule()}
              onUpdate={updateEditingRule}
              locale={locale}
            />
          ) : (
            <div className="empty-editor">
              <p>{t("selectRule")}</p>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}

function ToggleField(props: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle-field">
      <input
        checked={props.checked}
        onChange={(event) => props.onChange(event.currentTarget.checked)}
        type="checkbox"
      />
      <span>{props.label}</span>
    </label>
  );
}

function RuleEditor(props: {
  rule: RoutingRule;
  groupOptions: GroupOption[];
  locale: Locale;
  validationError: string | null;
  onCancel: () => void;
  onSave: () => void;
  onUpdate: <K extends keyof RoutingRule>(
    key: K,
    value: RoutingRule[K],
  ) => void;
}) {
  const {
    rule,
    groupOptions,
    locale,
    validationError,
    onCancel,
    onSave,
    onUpdate,
  } = props;
  const t = (key: string, variables?: Record<string, string | number>) =>
    translate(locale, key, variables);
  const initialGroupExists = groupOptions.some(
    (option) => option.name === rule.groupName.trim(),
  );
  const [groupMode, setGroupMode] = useState<"existing" | "new">(
    initialGroupExists ? "existing" : "new",
  );

  function selectGroup(value: string) {
    if (value === "__new__") {
      setGroupMode("new");
      onUpdate("groupName", "");
      return;
    }

    const option = groupOptions.find((group) => group.name === value);
    if (!option) return;
    setGroupMode("existing");
    onUpdate("groupName", option.name);
    onUpdate("color", option.color);
    onUpdate("collapse", option.collapse);
  }

  return (
    <div className="editor-form">
      <label>
        <span>{t("ruleName")}</span>
        <input
          onChange={(event) => onUpdate("name", event.currentTarget.value)}
          value={rule.name}
        />
      </label>
      <label className="toggle-field inline">
        <input
          checked={rule.enabled}
          onChange={(event) => onUpdate("enabled", event.currentTarget.checked)}
          type="checkbox"
        />
        <span>{t("enableRule")}</span>
      </label>
      <label>
        <span>{t("matchType")}</span>
        <select
          onChange={(event) =>
            onUpdate("matchType", event.currentTarget.value as MatchType)
          }
          value={rule.matchType}
        >
          {MATCH_TYPES.map((type) => (
            <option key={type} value={type}>
              {matchTypeLabel(locale, type)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t("pattern")}</span>
        <input
          onChange={(event) => onUpdate("pattern", event.currentTarget.value)}
          placeholder="github.com"
          value={rule.pattern}
        />
      </label>
      <label>
        <span>{t("groupName")}</span>
        <select
          onChange={(event) => selectGroup(event.currentTarget.value)}
          value={groupMode === "existing" ? rule.groupName.trim() : "__new__"}
        >
          {groupOptions.map((option) => (
            <option key={option.name} value={option.name}>
              {t("existingGroupOption", {
                name: option.name,
                count: option.ruleCount,
              })}
            </option>
          ))}
          <option value="__new__">{t("createNewGroup")}</option>
        </select>
      </label>
      {groupMode === "new" && (
        <label className="new-group-field">
          <span>{t("newGroupName")}</span>
          <input
            autoFocus
            onChange={(event) =>
              onUpdate("groupName", event.currentTarget.value)
            }
            placeholder={t("newGroupPlaceholder")}
            value={rule.groupName}
          />
        </label>
      )}
      <p className="field-help">
        {groupMode === "existing" ? t("existingGroupHelp") : t("newGroupHelp")}
      </p>
      <label>
        <span>{t("groupColor")}</span>
        <select
          disabled={groupMode === "existing"}
          onChange={(event) =>
            onUpdate("color", event.currentTarget.value as GroupColor)
          }
          value={rule.color}
        >
          {GROUP_COLORS.map((color) => (
            <option key={color} value={color}>
              {colorLabel(locale, color)}
            </option>
          ))}
        </select>
      </label>
      <label className="toggle-field inline">
        <input
          checked={rule.collapse}
          disabled={groupMode === "existing"}
          onChange={(event) =>
            onUpdate("collapse", event.currentTarget.checked)
          }
          type="checkbox"
        />
        <span>{t("autoCollapse")}</span>
      </label>
      <label>
        <span>{t("priority")}</span>
        <input
          onChange={(event) =>
            onUpdate("priority", Number(event.currentTarget.value))
          }
          type="number"
          value={rule.priority}
        />
      </label>

      {validationError && <p className="validation-error">{validationError}</p>}

      <div className="editor-actions">
        <button className="secondary-button" onClick={onCancel} type="button">
          <X size={16} />
          {t("cancel")}
        </button>
        <button
          className="primary-button"
          disabled={Boolean(validationError)}
          onClick={onSave}
          type="button"
        >
          <Save size={16} />
          {t("save")}
        </button>
      </div>
    </div>
  );
}
