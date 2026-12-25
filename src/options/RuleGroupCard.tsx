import {
  ArrowDown,
  ArrowUp,
  AlertTriangle,
  Pencil,
  Trash2,
  Palette,
} from "lucide-react";
import { useState } from "react";
import { Switch } from "../shared/components/Switch";
import { ColorPicker } from "../shared/components/ColorPicker";
import { translator, matchTypeLabel, conflictLabel } from "../shared/i18n";
import type { Locale, RoutingRule, RuleConflict } from "../shared/types";
import {
  applyGroupStyle,
  renameGroup,
  type GroupOption,
} from "../shared/rules";
import { Dialog } from "./ConfirmDialog";

interface Props {
  locale: Locale;
  group: GroupOption;
  groups: GroupOption[];
  rules: RoutingRule[];
  enabled: number;
  editingId?: string;
  conflicts: Map<string, RuleConflict>;
  edit: (r: RoutingRule) => void;
  remove: (r: RoutingRule) => void;
  move: (id: string, direction: 1 | -1) => void;
  update: (change: (rules: RoutingRule[]) => RoutingRule[]) => Promise<boolean>;
}

export function RuleGroupCard({
  locale,
  group,
  groups,
  rules,
  enabled,
  editingId,
  conflicts,
  edit,
  remove,
  move,
  update,
}: Props) {
  const t = translator(locale);
  const [draft, setDraft] = useState<GroupOption>();
  const [failed, setFailed] = useState(false);
  const { name, color, collapse, ruleCount } = group;
  const merge =
    draft &&
    draft.name.trim() !== name &&
    groups.some((g) => g.name === draft.name.trim());
  function style(current: RoutingRule[], next: GroupOption) {
    const source = current.find((r) => r.groupName === name);
    return source
      ? applyGroupStyle(current, {
          ...source,
          collapse: next.collapse,
          color: next.color,
          updatedAt: Date.now(),
        })
      : current;
  }
  const close = () => {
    setDraft(undefined);
    setFailed(false);
  };
  return (
    <article className="panel group" data-color={color}>
      <header className="row between">
        <div className="row">
          <h2 className="badge">{name}</h2>
          <button
            className="icon"
            aria-label={t("groupStyle", { name })}
            title={t("groupStyle", { name })}
            onClick={() => setDraft(group)}
          >
            <Palette size={16} />
          </button>
          <small>{t("groupStats", { enabled, total: ruleCount })}</small>
        </div>
        <div className="row controls">
          <span className="row">
            {t("defaultCollapse")}
            <Switch
              label={t("defaultCollapse") + " · " + name}
              checked={collapse}
              onChange={(value) =>
                void update((current) =>
                  style(current, { ...group, collapse: value }),
                )
              }
            />
          </span>
          <span className="row">
            {t("enabled")}
            <Switch
              label={t("groupSwitch", { name })}
              checked={enabled === ruleCount}
              onChange={(value) =>
                void update((current) =>
                  current.map((r) =>
                    r.groupName === name
                      ? { ...r, enabled: value, updatedAt: Date.now() }
                      : r,
                  ),
                )
              }
            />
          </span>
        </div>
      </header>
      {rules.map((rule) => {
        const conflict = conflicts.get(rule.id);
        const warning = conflict && conflictLabel(locale, conflict);
        return (
          <div
            key={rule.id}
            className={"rule" + (rule.id === editingId ? " editing" : "")}
          >
            <Switch
              label={t("toggleRule", { name: rule.name })}
              checked={rule.enabled}
              onChange={(value) =>
                void update((current) =>
                  current.map((r) =>
                    r.id === rule.id
                      ? { ...r, enabled: value, updatedAt: Date.now() }
                      : r,
                  ),
                )
              }
            />
            <span className="name">
              {rule.name}{" "}
              {warning && (
                <span title={warning} aria-label={warning} role="img">
                  <AlertTriangle className="danger" size={15} />
                </span>
              )}
            </span>
            <small>{matchTypeLabel(locale, rule.matchType)}</small>
            <code className="pattern">{rule.pattern}</code>
            <small title={t("priority")}>
              {t("priority")} {rule.priority}
            </small>
            <div className="row tools">
              {([-1, 1] as const).map((dir) => (
                <button
                  className="icon"
                  key={dir}
                  title={t(dir === -1 ? "earlierMatch" : "laterMatch")}
                  aria-label={t(dir === -1 ? "moveUp" : "moveDown", {
                    name: rule.name,
                  })}
                  onClick={() => move(rule.id, dir)}
                >
                  {dir < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                </button>
              ))}
              <button
                className="icon"
                aria-label={t("edit", { name: rule.name })}
                title={t("editRule")}
                onClick={() => edit(rule)}
              >
                <Pencil size={16} />
              </button>
              <button
                className="icon danger"
                aria-label={t("delete", { name: rule.name })}
                title={t("delete", { name: rule.name })}
                onClick={() => remove(rule)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        );
      })}
      {draft && (
        <Dialog
          title={t("groupStyle", { name })}
          locale={locale}
          onClose={close}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await update((current) =>
                renameGroup(style(current, draft), name, draft.name),
              );
              if (ok) close();
              else setFailed(true);
            }}
          >
            <label className="field">
              {t("rename")}
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            {merge ? (
              <p role="status">{t("mergeHint")}</p>
            ) : (
              <>
                <ColorPicker
                  value={draft.color}
                  locale={locale}
                  onChange={(value) => setDraft({ ...draft, color: value })}
                />
                <small>{t("sync", { count: ruleCount })}</small>
              </>
            )}
            {failed && <p role="alert">{t("saveFailed")}</p>}
            <div className="row actions">
              <button type="button" onClick={close}>
                {t("cancel")}
              </button>
              <button className="primary" disabled={!draft.name.trim()}>
                {t(merge ? "merge" : "save")}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </article>
  );
}
