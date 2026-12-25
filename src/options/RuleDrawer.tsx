import { useState } from "react";
import { Save } from "lucide-react";
import { MATCH_TYPES } from "../shared/constants";
import { Switch } from "../shared/components/Switch";
import { ColorPicker } from "../shared/components/ColorPicker";
import { matchTypeLabel, translator } from "../shared/i18n";
import { validateRule } from "../shared/import-export";
import type { Locale, RoutingRule, MatchType } from "../shared/types";
import type { GroupOption } from "../shared/rules";
import { Dialog } from "./ConfirmDialog";

interface Props {
  locale: Locale;
  groups: GroupOption[];
  initial: RoutingRule;
  existing: boolean;
  onClose: () => void;
  save: (rule: RoutingRule) => Promise<boolean>;
}

export function RuleDrawer({
  locale,
  groups,
  initial,
  existing,
  onClose,
  save,
}: Props) {
  const t = translator(locale);
  const [rule, setRule] = useState(initial);
  const [creating, setCreating] = useState(!initial.groupName);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const change = (patch: Partial<RoutingRule>) =>
    setRule((r) => ({ ...r, ...patch }));
  const group = groups.find((g) => g.name === rule.groupName.trim());
  const error = validateRule(rule);
  return (
    <Dialog
      drawer
      locale={locale}
      title={t(existing ? "editRule" : "newRule")}
      onClose={onClose}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (error || saving) return;
          setSaving(true);
          const ok = await save({
            ...rule,
            groupName: rule.groupName.trim(),
            name: rule.name.trim(),
            pattern: rule.pattern.trim(),
            updatedAt: Date.now(),
          });
          if (ok) onClose();
          else {
            setSaving(false);
            setFailed(true);
          }
        }}
      >
        <label className="field">
          {t("ruleName")}
          <input
            required
            value={rule.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <label className="field">
          {t("matchType")}
          <select
            value={rule.matchType}
            onChange={(e) => change({ matchType: e.target.value as MatchType })}
          >
            {MATCH_TYPES.map((key) => (
              <option key={key} value={key}>
                {matchTypeLabel(locale, key)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t("pattern")}
          <textarea
            required
            rows={2}
            spellCheck={false}
            value={rule.pattern}
            onChange={(e) => change({ pattern: e.target.value })}
          />
        </label>
        <label className="field">
          {t("groupName")}
          <select
            value={creating ? "" : rule.groupName}
            onChange={(e) => {
              const name = e.target.value;
              const target = groups.find((g) => g.name === name);
              setCreating(!target);
              change({
                groupName: name,
                color: target?.color ?? "blue",
                collapse: target?.collapse ?? false,
              });
            }}
          >
            {groups.map((g) => (
              <option key={g.name} value={g.name}>
                {t("existingGroupOption", { name: g.name, count: g.ruleCount })}
              </option>
            ))}
            <option value="">{t("createNewGroup")}</option>
          </select>
        </label>
        {creating && (
          <label className="field">
            {t("newGroupName")}
            <input
              required
              placeholder={t("newGroupPlaceholder")}
              value={rule.groupName}
              onChange={(e) => {
                const groupName = e.target.value;
                const target = groups.find((g) => g.name === groupName.trim());
                change(
                  target
                    ? {
                        groupName,
                        color: target.color,
                        collapse: target.collapse,
                      }
                    : { groupName },
                );
              }}
            />
          </label>
        )}
        <div className="field">
          {t("groupColor")}
          <ColorPicker
            locale={locale}
            value={rule.color}
            onChange={(color) => change({ color })}
          />
        </div>
        <div className="row between">
          {t("defaultCollapse")}
          <Switch
            label={t("defaultCollapse")}
            checked={rule.collapse}
            onChange={(collapse) => change({ collapse })}
          />
        </div>
        {group && (
          <small>
            {t("sync", {
              count:
                group.ruleCount +
                Number(!existing || initial.groupName !== group.name),
            })}
          </small>
        )}
        <label className="row between">
          {t("priority")}
          <input
            type="number"
            required
            step="any"
            value={Number.isFinite(rule.priority) ? rule.priority : ""}
            onChange={(e) => change({ priority: e.target.valueAsNumber })}
          />
        </label>
        <div className="row between">
          {t("enableRule")}
          <Switch
            label={t("enableRule")}
            checked={rule.enabled}
            onChange={(enabled) => change({ enabled })}
          />
        </div>
        {(failed || (error && rule.pattern && rule.name && rule.groupName)) && (
          <p role="alert" className="danger">
            {t(error ?? "saveFailed")}
          </p>
        )}
        <div className="row actions">
          <button type="button" onClick={onClose}>
            {t("cancel")}
          </button>
          <button className="primary" disabled={!!error || saving}>
            <Save size={15} />
            {t("save")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
