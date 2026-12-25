import type { GroupColor, Locale, MatchType, RuleConflict } from "./types";

const zhCN: Record<string, string> = {
  rules: "规则管理",
  general: "常规设置",
  theme: "主题",
  system: "跟随系统",
  light: "浅色",
  dark: "深色",
  appearance: "外观与语言",
  shortcut: "键盘快捷键",
  shortcuts: "管理快捷键",
  unassigned: "未分配",
  danger: "危险操作",
  dangerHelp: "删除所有分组规则，保留常规设置。",
  rename: "重命名分组",
  merge: "确认合并",
  mergeHint: "已有同名分组。合并后将沿用目标分组的颜色和折叠设置。",
  sync: "颜色与折叠设置会同步到此组全部 {count} 条规则。",
  groupSwitch: "启用整个分组 {name}",
  groupStyle: "编辑分组 {name}",
  defaultCollapse: "默认折叠",
  presets: "添加预设",
  presetsHint: "可多选。跳过匹配类型和内容相同的规则，保留已有分组样式。",
  add: "添加所选",
  added: "新增 {count} 条规则",
  clearSearch: "清除搜索",
  noResults: "没有找到规则",
  emptyHint: "新建一条规则，或从常用网站预设开始。",
  undo: "撤销",
  running: "运行中",
  paused: "已暂停",
  current: "当前标签页",
  matched: "匹配到 {name}",
  noRule: "此网站还没有匹配规则",
  unsupported: "打开普通网页即可添加规则",
  quickAdd: "为此域名添加规则",
  saveRoute: "保存并归组",
  savedOnly: "已保存规则，当前标签页未移动",
  savedRoute: "已保存规则并归组",
  window: "当前窗口",
  noGroups: "此窗口还没有分组",
  collapseAll: "全部折叠",
  expandAll: "全部展开",
  allWindows: "整理全部窗口",
  counts:
    "归组 {groupedCount} 个标签页 · 移出 {ungroupedCount} 个 · 涉及 {groupCount} 个目标组",
  chooseGroup: "选择分组",
  toggleRule: "启用规则 {name}",
  close: "关闭",
  chromeExtension: "Chrome 扩展",
  language: "语言",
  chinese: "中文",
  english: "英文",
  optionsTitle: "Auto Tab Router · 选项",
  importRules: "导入规则",
  exportRules: "导出规则",
  newRule: "新增规则",
  clearRules: "清空规则",
  globalSettings: "全局设置",
  enableExtension: "启用扩展",
  ignorePinnedTabs: "忽略固定标签页",
  moveGroupedTabs: "移动已分组标签页",
  alwaysCollapseGroups: "始终折叠分组",
  debugLogs: "调试日志",
  ignoreInternalPages: "忽略浏览器内部页面",
  debounceDelay: "防抖延迟（毫秒）",
  searchPlaceholder: "搜索规则、分组或匹配内容",
  testUrl: "测试网址",
  noMatch: "无匹配",
  matchedRule: "命中：{name} → {group}",
  conflictSummary: "检测到 {count} 个规则冲突，请检查带警告标记的规则。",
  undoDelete: "撤销删除“{name}”",
  undoClear: "撤销清空 {count} 条规则",
  ruleList: "规则列表",
  ruleStats: "{groups} 个分组 / {visible}{total} 条规则",
  ofTotal: "（共 {count} 条）",
  groupStats: "已启用 {enabled} / 共 {total} 条",
  enabled: "启用",
  ruleName: "规则名称",
  matchType: "匹配类型",
  pattern: "匹配内容",
  color: "颜色",
  priority: "优先级",
  actions: "操作",
  edit: "编辑 {name}",
  delete: "删除 {name}",
  moveUp: "向上移动 {name}",
  moveDown: "向下移动 {name}",
  earlierMatch: "同优先级时提前匹配",
  laterMatch: "同优先级时延后匹配",
  noRules: "还没有规则。",
  editRule: "编辑规则",
  ruleDetails: "规则详情",
  selectRule: "选择一条规则，或新建规则。",
  enableRule: "启用规则",
  groupName: "分组名称",
  createNewGroup: "+ 新建分组",
  newGroupName: "新分组名称",
  newGroupPlaceholder: "例如：开发工具",
  existingGroupOption: "{name}（{count} 条规则）",
  existingGroupHelp: "已有分组会自动沿用相同的颜色和折叠设置。",
  newGroupHelp: "输入新名称，并为这个分组设置颜色和折叠方式。",
  groupColor: "标签组颜色",
  autoCollapse: "自动折叠",
  cancel: "取消",
  save: "保存",
  loading: "加载中…",
  confirmClearRules: "确定清空全部 {count} 条规则吗？清空后可以立即撤销。",
  rulesSaved: "规则已保存。",
  settingsSaved: "设置已保存。",
  saveFailed: "保存失败。",
  loadFailed: "加载设置失败。",
  ruleDeleted: "规则已删除，可撤销。",
  rulesCleared: "已清空 {count} 条规则，可撤销。",
  ruleEnabled: "规则已启用。",
  ruleDisabled: "规则已禁用。",
  rulesRestored: "已恢复规则。",
  orderUpdated: "规则顺序已更新。",
  importReplaced: "已替换为 {count} 条规则。",
  importAdded: "已导入 {count} 条规则。",
  importFailed: "导入失败。",
  ruleImportError: "第 {index} 条规则：{detail}",
  tabGroups: "标签分组",
  enableAutoGrouping: "启用自动分组",
  ruleCount: "{count} 条规则",
  organizing: "整理中…",
  organizeWindow: "立即整理当前窗口",
  manageRules: "管理规则",
  organizeDone: "当前窗口已整理。",
  organizeFailed: "整理失败，请查看扩展日志。",
  unnamedGroup: "未命名分组",
  duplicateMatch: "与“{detail}”使用相同匹配条件",
  groupStyleConflict: "分组“{detail}”的颜色或折叠配置不一致",
  "Rule name is required.": "请输入规则名称。",
  "Pattern is required.": "请输入匹配内容。",
  "Group name is required.": "请输入分组名称。",
  "Match type is invalid.": "匹配类型无效。",
  "Group color is invalid.": "分组颜色无效。",
  "Priority must be a finite number.": "优先级必须是有效数字。",
  "Regex pattern is invalid.": "正则表达式无效。",
  "Only import format version 1 is supported.": "仅支持版本 1 的规则文件。",
  "Import JSON must include a rules array.": "规则文件必须包含 rules 数组。",
  "Import mode must be append or replace.": "导入模式只能是追加或替换。",
};

const en: Record<string, string> = {
  rules: "Rules",
  general: "General",
  theme: "Theme",
  system: "System",
  light: "Light",
  dark: "Dark",
  appearance: "Appearance & language",
  shortcut: "Keyboard shortcut",
  shortcuts: "Manage shortcuts",
  unassigned: "Unassigned",
  danger: "Danger zone",
  dangerHelp: "Remove all routing rules and keep your settings.",
  rename: "Rename group",
  merge: "Merge groups",
  mergeHint:
    "This group exists. Merging will use its color and collapse settings.",
  sync: "Color and collapse settings apply to all rules in this group ({count}).",
  groupSwitch: "Enable all rules in {name}",
  groupStyle: "Edit group {name}",
  defaultCollapse: "Collapse by default",
  presets: "Add presets",
  presetsHint:
    "Select one or more packs. Existing matches and group styles are preserved.",
  add: "Add selected",
  added: "Rules added · {count}",
  clearSearch: "Clear search",
  noResults: "No results",
  emptyHint: "Create a rule or start with a preset for popular sites.",
  undo: "Undo",
  running: "Active",
  paused: "Paused",
  current: "Current tab",
  matched: "Matched {name}",
  noRule: "No matching rule for this site",
  unsupported: "Open a website to add a rule",
  quickAdd: "Add domain rule",
  saveRoute: "Save & group",
  savedOnly: "Rule saved. Tab could not be moved.",
  savedRoute: "Rule saved and tab grouped",
  window: "Current window",
  noGroups: "No groups in this window",
  collapseAll: "Collapse all",
  expandAll: "Expand all",
  allWindows: "Organize all windows",
  counts:
    "Moved {groupedCount} · Ungrouped {ungroupedCount} · Target groups {groupCount}",
  chooseGroup: "Choose group",
  toggleRule: "Enable rule {name}",
  close: "Close",
  chromeExtension: "Chrome Extension",
  language: "Language",
  chinese: "Chinese",
  english: "English",
  optionsTitle: "Auto Tab Router · Options",
  importRules: "Import rules",
  exportRules: "Export rules",
  newRule: "New rule",
  clearRules: "Clear rules",
  globalSettings: "Global settings",
  enableExtension: "Enable extension",
  ignorePinnedTabs: "Ignore pinned tabs",
  moveGroupedTabs: "Move grouped tabs",
  alwaysCollapseGroups: "Always collapse groups",
  debugLogs: "Debug logs",
  ignoreInternalPages: "Ignore internal pages",
  debounceDelay: "Debounce delay (ms)",
  searchPlaceholder: "Search rules, groups, or patterns",
  testUrl: "Test URL",
  noMatch: "No match",
  matchedRule: "Match: {name} → {group}",
  conflictSummary:
    "Found {count} rule conflicts. Review rules marked with a warning.",
  undoDelete: "Undo deletion of “{name}”",
  undoClear: "Undo clearing {count} rules",
  ruleList: "Rules",
  ruleStats: "{groups} groups / {visible}{total} rules",
  ofTotal: " of {count}",
  groupStats: "{enabled} of {total} enabled",
  enabled: "Enabled",
  ruleName: "Rule name",
  matchType: "Match type",
  pattern: "Pattern",
  color: "Color",
  priority: "Priority",
  actions: "Actions",
  edit: "Edit {name}",
  delete: "Delete {name}",
  moveUp: "Move {name} up",
  moveDown: "Move {name} down",
  earlierMatch: "Match earlier when priorities are equal",
  laterMatch: "Match later when priorities are equal",
  noRules: "No rules yet.",
  editRule: "Edit rule",
  ruleDetails: "Rule details",
  selectRule: "Select a rule or create a new one.",
  enableRule: "Enable rule",
  groupName: "Group name",
  createNewGroup: "+ Create new group",
  newGroupName: "New group name",
  newGroupPlaceholder: "For example: Development tools",
  existingGroupOption: "{name} ({count} rules)",
  existingGroupHelp:
    "Existing groups automatically reuse their color and collapse settings.",
  newGroupHelp:
    "Enter a new name, then choose its color and collapse behavior.",
  groupColor: "Tab group color",
  autoCollapse: "Auto collapse",
  cancel: "Cancel",
  save: "Save",
  loading: "Loading…",
  confirmClearRules:
    "Clear all {count} rules? You can undo immediately afterward.",
  rulesSaved: "Rules saved.",
  settingsSaved: "Settings saved.",
  saveFailed: "Save failed.",
  loadFailed: "Failed to load settings.",
  ruleDeleted: "Rule deleted. You can undo this action.",
  rulesCleared: "Cleared {count} rules. You can undo this action.",
  ruleEnabled: "Rule enabled.",
  ruleDisabled: "Rule disabled.",
  rulesRestored: "Rules restored.",
  orderUpdated: "Rule order updated.",
  importReplaced: "Replaced rules with {count} entries.",
  importAdded: "Imported {count} rules.",
  importFailed: "Import failed.",
  ruleImportError: "Rule {index}: {detail}",
  tabGroups: "Tab groups",
  enableAutoGrouping: "Enable automatic grouping",
  ruleCount: "{count} rules",
  organizing: "Organizing…",
  organizeWindow: "Organize current window",
  manageRules: "Manage rules",
  organizeDone: "Current window organized.",
  organizeFailed: "Organization failed. Check the extension logs.",
  unnamedGroup: "Unnamed group",
  duplicateMatch: "Uses the same match condition as “{detail}”",
  groupStyleConflict:
    "Group “{detail}” has inconsistent color or collapse settings",
  "Rule name is required.": "Rule name is required.",
  "Pattern is required.": "Pattern is required.",
  "Group name is required.": "Group name is required.",
  "Match type is invalid.": "Match type is invalid.",
  "Group color is invalid.": "Group color is invalid.",
  "Priority must be a finite number.": "Priority must be a finite number.",
  "Regex pattern is invalid.": "Regex pattern is invalid.",
  "Only import format version 1 is supported.":
    "Only rule file version 1 is supported.",
  "Import JSON must include a rules array.":
    "The rule file must include a rules array.",
  "Import mode must be append or replace.":
    "Import mode must be append or replace.",
};

const dictionaries: Record<Locale, Record<string, string>> = {
  "zh-CN": zhCN,
  en,
};

export function translate(
  locale: Locale,
  key: string,
  variables: Record<string, string | number> = {},
): string {
  if (locale === "en" && key === "ruleCount" && variables.count === 1)
    return "1 rule";
  if (locale === "en" && key === "ruleStats") {
    const groups = variables.groups === 1 ? "group" : "groups";
    const rules =
      variables.visible === 1 && !variables.total ? "rule" : "rules";
    return `${variables.groups} ${groups} / ${variables.visible}${variables.total} ${rules}`;
  }
  const template = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) =>
    String(variables[name] ?? `{${name}}`),
  );
}

export function errorLabel(
  locale: Locale,
  error: unknown,
  fallbackKey: string,
): string {
  if (!(error instanceof Error)) return translate(locale, fallbackKey);

  const ruleError = /^Rule (\d+): (.+)$/.exec(error.message);
  if (ruleError) {
    return translate(locale, "ruleImportError", {
      index: ruleError[1],
      detail: translate(locale, ruleError[2]),
    });
  }

  return dictionaries[locale][error.message] ?? translate(locale, fallbackKey);
}

const matchTypeKeys: Record<MatchType, [string, string]> = {
  domain: ["精确域名", "Exact domain"],
  domain_suffix: ["域名及子域名", "Domain and subdomains"],
  url_contains: ["网址包含", "URL contains"],
  url_prefix: ["网址前缀", "URL prefix"],
  regex: ["正则表达式", "Regular expression"],
};

const colorKeys: Record<GroupColor, [string, string]> = {
  grey: ["灰色", "Grey"],
  blue: ["蓝色", "Blue"],
  red: ["红色", "Red"],
  yellow: ["黄色", "Yellow"],
  green: ["绿色", "Green"],
  pink: ["粉色", "Pink"],
  purple: ["紫色", "Purple"],
  cyan: ["青色", "Cyan"],
  orange: ["橙色", "Orange"],
};

export function matchTypeLabel(locale: Locale, type: MatchType): string {
  return matchTypeKeys[type][locale === "zh-CN" ? 0 : 1];
}

export function colorLabel(locale: Locale, color: GroupColor): string {
  return colorKeys[color][locale === "zh-CN" ? 0 : 1];
}

export function conflictLabel(locale: Locale, conflict: RuleConflict): string {
  return translate(
    locale,
    conflict.kind === "duplicate-match"
      ? "duplicateMatch"
      : "groupStyleConflict",
    { detail: conflict.detail },
  );
}

export function translator(locale: Locale) {
  return (key: string, variables?: Record<string, string | number>) =>
    translate(locale, key, variables);
}
