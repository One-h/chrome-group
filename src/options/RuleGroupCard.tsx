import { Icon, SiteIcon } from "../shared/components/Icons";
import { Actions } from "../shared/components/Actions";
import { createBlankRule } from "../shared/import-export";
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

const prefix = {
  domain: "= ",
  domain_suffix: "*.",
  url_contains: "contains ",
  url_prefix: "prefix ",
  regex: "regex ",
};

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
  const [folded, setFolded] = useState(false);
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
    <article className="group" data-color={color}>
      <header className="row">
        <h2>
          <button
            className="plain tab"
            aria-expanded={!folded}
            title={
              name + " · " + t("groupStats", { enabled, total: ruleCount })
            }
            onClick={() => setFolded(!folded)}
          >
            <svg
              aria-hidden="true"
              preserveAspectRatio="none"
              viewBox="0 0 136 36"
              className="ear"
            >
              <path d="M0 36V15Q0 1 14 1H102Q112 1 116 12L121 26Q125 36 136 36Z" />
            </svg>
            <i className="dot" />
            <span>{name}</span>
            <span className="count">{rules.length}</span>
            <Icon name="down" size={14} />
          </button>
        </h2>
        <button
          className="icon"
          aria-label={t("addHere", { name })}
          title={t("newRule")}
          onClick={() =>
            edit({ ...createBlankRule(), groupName: name, color, collapse })
          }
        >
          <Icon name="plus" />
        </button>
        <Actions
          label={t("actions") + " · " + name}
          trigger={<Icon name="dots" size={16} />}
        >
          <button onClick={() => setDraft(group)}>
            <Palette size={16} />
            {t("groupStyle", { name })}
          </button>
          <small>{t("groupStats", { enabled, total: ruleCount })}</small>
          <div className="row between">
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
          </div>
          <div className="row between">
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
          </div>
        </Actions>
      </header>
      {!folded && (
        <div className="rows">
          {rules.map((rule) => {
            const conflict = conflicts.get(rule.id);
            const warning = conflict && conflictLabel(locale, conflict);
            const label = t("toggleRule", { name: rule.name });
            return (
              <div
                key={rule.id}
                className={"rule" + (rule.id === editingId ? " editing" : "")}
                data-disabled={!rule.enabled}
              >
                <button
                  className="plain site"
                  aria-label={[
                    t("edit", { name: rule.name }),
                    rule.priority !== 10 && t("priority") + " " + rule.priority,
                    warning,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  onClick={() => edit(rule)}
                >
                  <SiteIcon pattern={rule.pattern} />
                  <span>{rule.name}</span>
                  {rule.priority !== 10 && (
                    <span className="priority">
                      {t("priority")} {rule.priority}
                    </span>
                  )}
                  {warning && (
                    <span title={warning} aria-label={warning} role="img">
                      <AlertTriangle className="danger" size={15} />
                    </span>
                  )}
                </button>
                <code title={matchTypeLabel(locale, rule.matchType)}>
                  {prefix[rule.matchType]}
                  {rule.pattern}
                </code>
                <button
                  className="icon toggle"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={label}
                  title={label}
                  onClick={() =>
                    void update((current) =>
                      current.map((r) =>
                        r.id === rule.id
                          ? { ...r, enabled: !r.enabled, updatedAt: Date.now() }
                          : r,
                      ),
                    )
                  }
                >
                  <span>{rule.enabled && <Icon name="check" size={13} />}</span>
                </button>
                <Actions label={t("actions") + " · " + rule.name}>
                  <button onClick={() => edit(rule)}>
                    <Pencil size={16} />
                    {t("editRule")}
                  </button>
                  {([-1, 1] as const).map((dir) => (
                    <button
                      key={dir}
                      aria-label={t(dir === -1 ? "moveUp" : "moveDown", {
                        name: rule.name,
                      })}
                      onClick={() => move(rule.id, dir)}
                    >
                      {dir < 0 ? (
                        <ArrowUp size={16} />
                      ) : (
                        <ArrowDown size={16} />
                      )}
                      {t(dir === -1 ? "earlierMatch" : "laterMatch")}
                    </button>
                  ))}
                  <button className="danger" onClick={() => remove(rule)}>
                    <Trash2 size={16} />
                    {t("delete", { name: rule.name })}
                  </button>
                </Actions>
              </div>
            );
          })}
        </div>
      )}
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
