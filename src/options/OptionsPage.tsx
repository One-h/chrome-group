import {
  Check,
  Download,
  FileInput,
  Pencil,
  Plus,
  Save,
  Trash2,
  X
} from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { GROUP_COLORS, MATCH_TYPES } from "../shared/constants";
import {
  createBlankRule,
  exportRulesPayload,
  parseImportPayload,
  validateRule
} from "../shared/import-export";
import { getStorageState, saveRules, saveSettings } from "../shared/storage";
import type { ExtensionSettings, GroupColor, MatchType, RoutingRule } from "../shared/types";

type SaveState = "idle" | "saving" | "saved" | "error";

interface RuleGroup {
  groupName: string;
  enabledCount: number;
  rules: RoutingRule[];
}

function cloneRule(rule: RoutingRule): RoutingRule {
  return { ...rule };
}

function sortRules(rules: RoutingRule[]): RoutingRule[] {
  return [...rules].sort((left, right) => right.priority - left.priority || left.createdAt - right.createdAt);
}

function groupRulesByName(rules: RoutingRule[]): RuleGroup[] {
  const groups = new Map<string, RoutingRule[]>();

  for (const rule of rules) {
    const groupName = rule.groupName.trim() || "未命名分组";
    groups.set(groupName, [...(groups.get(groupName) ?? []), rule]);
  }

  return Array.from(groups, ([groupName, groupedRules]) => ({
    groupName,
    enabledCount: groupedRules.filter((rule) => rule.enabled).length,
    rules: groupedRules
  })).sort((left, right) => left.groupName.localeCompare(right.groupName, "zh-Hans-CN"));
}

export function OptionsPage() {
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [settings, setSettings] = useState<ExtensionSettings | null>(null);
  const [editingRule, setEditingRule] = useState<RoutingRule | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [message, setMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const validationError = useMemo(
    () => (editingRule ? validateRule(editingRule) : null),
    [editingRule]
  );
  const groupedRules = useMemo(() => groupRulesByName(rules), [rules]);

  useEffect(() => {
    void loadState();
  }, []);

  async function loadState() {
    const state = await getStorageState();
    setRules(sortRules(state.rules));
    setSettings(state.settings);
  }

  async function persistRules(nextRules: RoutingRule[], successMessage = "规则已保存。") {
    setSaveState("saving");

    try {
      await saveRules(nextRules);
      setRules(sortRules(nextRules));
      setSaveState("saved");
      setMessage(successMessage);
      window.setTimeout(() => setSaveState("idle"), 1400);
    } catch (error) {
      setSaveState("error");
      setMessage(error instanceof Error ? error.message : "保存失败。");
    }
  }

  async function persistSettings(nextSettings: ExtensionSettings) {
    setSettings(nextSettings);
    setSaveState("saving");

    try {
      await saveSettings(nextSettings);
      setSaveState("saved");
      setMessage("设置已保存。");
      window.setTimeout(() => setSaveState("idle"), 1400);
    } catch (error) {
      setSaveState("error");
      setMessage(error instanceof Error ? error.message : "保存失败。");
    }
  }

  function startNewRule() {
    setEditingRule(createBlankRule());
  }

  function updateEditingRule<K extends keyof RoutingRule>(key: K, value: RoutingRule[K]) {
    setEditingRule((rule) => (rule ? { ...rule, [key]: value, updatedAt: Date.now() } : rule));
  }

  async function saveEditingRule() {
    if (!editingRule || validationError) {
      return;
    }

    const nextRules = rules.some((rule) => rule.id === editingRule.id)
      ? rules.map((rule) => (rule.id === editingRule.id ? editingRule : rule))
      : [...rules, editingRule];

    await persistRules(nextRules);
    setEditingRule(null);
  }

  async function deleteRule(ruleId: string) {
    const nextRules = rules.filter((rule) => rule.id !== ruleId);
    await persistRules(nextRules, "规则已删除。");

    if (editingRule?.id === ruleId) {
      setEditingRule(null);
    }
  }

  async function toggleRule(rule: RoutingRule, enabled: boolean) {
    await persistRules(
      rules.map((item) =>
        item.id === rule.id ? { ...item, enabled, updatedAt: Date.now() } : item
      ),
      enabled ? "规则已启用。" : "规则已禁用。"
    );
  }

  function exportRules() {
    if (!settings) {
      return;
    }

    const payload = exportRulesPayload(rules, settings);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json"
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
      await persistRules([...rules, ...imported.rules], `已导入 ${imported.rules.length} 条规则。`);

      if (imported.settings) {
        await persistSettings({ ...settings, ...imported.settings });
      }
    } catch (error) {
      setSaveState("error");
      setMessage(error instanceof Error ? error.message : "导入失败。");
    } finally {
      event.currentTarget.value = "";
    }
  }

  if (!settings) {
    return <main className="page-shell">Loading...</main>;
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">Chrome Extension</p>
          <h1>Auto Tab Router</h1>
        </div>
        <div className="header-actions">
          <input
            accept="application/json"
            className="hidden-input"
            onChange={(event) => void importRules(event)}
            ref={fileInputRef}
            type="file"
          />
          <button className="secondary-button" onClick={() => fileInputRef.current?.click()} type="button">
            <FileInput size={16} />
            导入规则
          </button>
          <button className="secondary-button" onClick={exportRules} type="button">
            <Download size={16} />
            导出规则
          </button>
          <button className="primary-button" onClick={startNewRule} type="button">
            <Plus size={16} />
            新增规则
          </button>
        </div>
      </header>

      <section className="settings-grid" aria-label="Global settings">
        <ToggleField
          checked={settings.enabled}
          label="启用扩展"
          onChange={(value) => void persistSettings({ ...settings, enabled: value })}
        />
        <ToggleField
          checked={settings.ignorePinnedTabs}
          label="忽略 pinned tabs"
          onChange={(value) => void persistSettings({ ...settings, ignorePinnedTabs: value })}
        />
        <ToggleField
          checked={settings.moveExistingGroupedTabs}
          label="移动已分组 tabs"
          onChange={(value) => void persistSettings({ ...settings, moveExistingGroupedTabs: value })}
        />
        <ToggleField
          checked={settings.autoCollapseGroups}
          label="总是折叠分组"
          onChange={(value) => void persistSettings({ ...settings, autoCollapseGroups: value })}
        />
        <ToggleField
          checked={settings.debugMode}
          label="Debug 日志"
          onChange={(value) => void persistSettings({ ...settings, debugMode: value })}
        />
        <label className="number-field">
          <span>Debounce ms</span>
          <input
            min={0}
            onChange={(event) =>
              void persistSettings({
                ...settings,
                debounceMs: Number(event.currentTarget.value)
              })
            }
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

      <section className="content-layout">
        <div className="rules-panel">
          <div className="section-header">
            <h2>规则列表</h2>
            <span>{groupedRules.length} groups / {rules.length} total</span>
          </div>
          <div className="grouped-rules">
            {groupedRules.map((group) => (
              <section className="rule-group" key={group.groupName}>
                <header className="rule-group-header">
                  <div>
                    <h3>{group.groupName}</h3>
                    <span>{group.enabledCount} enabled / {group.rules.length} rules</span>
                  </div>
                  <div className="group-colors" aria-label={`${group.groupName} colors`}>
                    {Array.from(new Set(group.rules.map((rule) => rule.color))).map((color) => (
                      <span
                        aria-label={color}
                        className={`group-color-dot color-${color}`}
                        key={color}
                        title={color}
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
                        <th>启用</th>
                        <th>规则名</th>
                        <th>匹配方式</th>
                        <th>匹配内容</th>
                        <th>颜色</th>
                        <th>优先级</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.rules.map((rule) => (
                        <tr key={rule.id}>
                          <td>
                            <input
                              checked={rule.enabled}
                              onChange={(event) => void toggleRule(rule, event.currentTarget.checked)}
                              type="checkbox"
                            />
                          </td>
                          <td>{rule.name}</td>
                          <td>{rule.matchType}</td>
                          <td className="mono-cell">{rule.pattern}</td>
                          <td>
                            <span className={`color-chip color-${rule.color}`}>{rule.color}</span>
                          </td>
                          <td>{rule.priority}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                aria-label={`Edit ${rule.name}`}
                                className="icon-button"
                                onClick={() => setEditingRule(cloneRule(rule))}
                                type="button"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                aria-label={`Delete ${rule.name}`}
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
                <p>还没有规则。</p>
              </div>
            )}
          </div>
        </div>

        <aside className="editor-panel">
          <div className="section-header">
            <h2>{editingRule ? "编辑规则" : "规则详情"}</h2>
          </div>
          {editingRule ? (
            <RuleEditor
              rule={editingRule}
              validationError={validationError}
              onCancel={() => setEditingRule(null)}
              onSave={() => void saveEditingRule()}
              onUpdate={updateEditingRule}
            />
          ) : (
            <div className="empty-editor">
              <p>选择一条规则，或新建规则。</p>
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
  validationError: string | null;
  onCancel: () => void;
  onSave: () => void;
  onUpdate: <K extends keyof RoutingRule>(key: K, value: RoutingRule[K]) => void;
}) {
  const { rule, validationError, onCancel, onSave, onUpdate } = props;

  return (
    <div className="editor-form">
      <label>
        <span>规则名称</span>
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
        <span>启用规则</span>
      </label>
      <label>
        <span>匹配类型</span>
        <select
          onChange={(event) => onUpdate("matchType", event.currentTarget.value as MatchType)}
          value={rule.matchType}
        >
          {MATCH_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>匹配内容</span>
        <input
          onChange={(event) => onUpdate("pattern", event.currentTarget.value)}
          placeholder="github.com"
          value={rule.pattern}
        />
      </label>
      <label>
        <span>分组名称</span>
        <input
          onChange={(event) => onUpdate("groupName", event.currentTarget.value)}
          placeholder="开发"
          value={rule.groupName}
        />
      </label>
      <label>
        <span>标签组颜色</span>
        <select
          onChange={(event) => onUpdate("color", event.currentTarget.value as GroupColor)}
          value={rule.color}
        >
          {GROUP_COLORS.map((color) => (
            <option key={color} value={color}>
              {color}
            </option>
          ))}
        </select>
      </label>
      <label className="toggle-field inline">
        <input
          checked={rule.collapse}
          onChange={(event) => onUpdate("collapse", event.currentTarget.checked)}
          type="checkbox"
        />
        <span>自动折叠</span>
      </label>
      <label>
        <span>优先级</span>
        <input
          onChange={(event) => onUpdate("priority", Number(event.currentTarget.value))}
          type="number"
          value={rule.priority}
        />
      </label>

      {validationError && <p className="validation-error">{validationError}</p>}

      <div className="editor-actions">
        <button className="secondary-button" onClick={onCancel} type="button">
          <X size={16} />
          取消
        </button>
        <button
          className="primary-button"
          disabled={Boolean(validationError)}
          onClick={onSave}
          type="button"
        >
          <Save size={16} />
          保存
        </button>
      </div>
    </div>
  );
}
