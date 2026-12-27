# Auto Tab Router (chrome-group)

**[English](./README.md) | [简体中文](./README.zh-CN.md)**

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)
[![MIT License](https://img.shields.io/badge/License-MIT-38825B)](./LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6)
[![100% Local / Privacy-First](https://img.shields.io/badge/100%25_Local-Privacy--First-8B4C32)](./PRIVACY.md)

<img src="./public/icons/icon128.png" alt="Auto Tab Router" width="80" align="right">

用网址规则把标签页自动归入 Chrome 原生标签页组。打开 GitHub 仓库，标签页就会进入**开发**组。访问 `openai.com`，页面会进入 **AI** 组。想把新网站放进某个组，在弹窗里点一下组名即可。

Auto Tab Router 是一款注重隐私的 Manifest V3 扩展。规则匹配完全在本地完成，界面支持浅色和深色主题，可切换简体中文和英文。

## 从源码安装

需要 Chrome 102 或更高版本。构建和检查推荐使用附带 npm 的 Node.js 22.x（22.13 及以上）。[持续集成](./.github/workflows/ci.yml)使用 Node 22。

```bash
git clone https://github.com/One-h/chrome-group.git
cd chrome-group
npm ci
npm run build
```

1. 打开 `chrome://extensions`，启用「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择刚生成的 `dist/` 目录。
3. 在新标签页打开 `https://github.com/`。首次安装时，中文界面的默认规则会为 `github.com` 创建蓝色的「开发」组。另一条默认规则会将 `openai.com` 归入「AI」组。两条规则都覆盖子域名。

## 一键归组

保留「开发」组，在新标签页访问 `https://developer.mozilla.org/`，打开扩展弹窗。如果没有规则命中，直接点击「当前窗口」下的「开发」。扩展会为 `developer.mozilla.org` 保存一条**精确域名**规则，并立即尝试移动当前标签页。以后访问这个主机名时，同一条规则会继续生效。

- **选择其他分组**。点击「添加到分组」，从已有规则的分组中选择，或创建新分组，再点「保存并归组」。只有未命中规则的 HTTP(S) 网页可以快捷添加。已有匹配时，弹窗会显示命中的规则和目标组。
- **整理已打开的标签页**。点击「整理当前窗口」，或使用建议快捷键 `Alt+Shift+G`。可在「常规设置 → 管理快捷键」查看或修改。齿轮菜单可以整理全部窗口、折叠或展开当前窗口的所有分组、暂停自动分组，或进入「管理规则」。
- **查看整理结果**。暂停自动分组时仍可手动整理，跳过标签页的设置依然有效。因此，即使规则已保存，固定标签页也可能留在原处。统计只计实际归组和移出的标签页，以及接收标签页的不同目标组。重复整理已在目标组的标签页不会增加计数。

## 管理规则与外观

在弹窗的齿轮菜单中点击「管理规则」。弹窗和规则编辑器的分组颜色一致，都会随主题调整。在「常规设置 → 外观与语言」中选择「跟随系统」（默认）、「浅色」或「深色」，也可以切换语言。

- **暖色文件夹标签**按目标组展示规则，支持 Chrome 的九种分组颜色。点击文件夹标签可以收起规则列表。在「⋯」菜单中可整组启停规则、修改颜色和默认折叠状态，或重命名分组。与已有分组重名时，确认合并会沿用目标组的样式。
- **新增规则**会打开编辑侧栏，可设置名称、匹配类型、匹配内容、优先级和目标组。可以单独启停规则，在规则菜单里调整顺序，查看冲突提示。删除规则或在「常规设置」中清空全部规则后，可以立即撤销。
- **预设**提供开发、AI 工具、文档办公、设计与媒体四类规则。添加时会跳过匹配类型和内容都相同的规则，并保留已有分组样式。

### 测试网址

在「规则」页按 `/` 聚焦「搜索规则或测试网址」。输入文字可筛选规则，粘贴带 `https://` 的完整网址可预览命中结果，不会移动标签页。可以把下列规则放在一起测试。第二行直接沿用默认的 GitHub 规则即可，中文环境下初始组名为「开发」，对应表中的 Dev。

| 匹配类型                        | 匹配内容                                 | 优先级 | 测试网址                                       | 目标组  |
| ------------------------------- | ---------------------------------------- | -----: | ---------------------------------------------- | ------- |
| 精确域名（`domain`）            | `docs.github.com`                        |     20 | `https://docs.github.com/en`                   | Docs    |
| 域名及子域名（`domain_suffix`） | `github.com`                             |     10 | `https://github.com/One-h/chrome-group`        | Dev     |
| 网址包含（`url_contains`）      | `/pull/`                                 |     30 | `https://github.com/One-h/chrome-group/pull/3` | Review  |
| 网址前缀（`url_prefix`）        | `https://docs.google.com/spreadsheets/`  |     20 | `https://docs.google.com/spreadsheets/d/123`   | Sheets  |
| 正则表达式（`regex`）           | `^https://example[.]org/tickets/[0-9]+$` |     20 | `https://example.org/tickets/42`               | Support |

**第一条命中的已启用规则生效**。先比较优先级，数字越大越靠前。相同时先看 `order`，数值小的优先，再看创建时间，较早的优先。示例中 PR 页面会进入 **Review** 组，因为 30 高于 10。精确域名只匹配指定的主机名。「域名及子域名」直接填域名即可。网址文本匹配区分大小写，正则表达式使用 JavaScript 语法，两端无需加斜杠。

### 标签页如何归组

```mermaid
flowchart TD
    A["新建标签页或网址变化"] --> B{"自动分组已开启？"}
    B -->|是| C["等待设置的延迟时间"]
    B -->|否| S["标签页留在原处"]
    C --> D{"标签页符合整理条件？"}
    M["手动整理"] --> D
    D -->|否| S
    D -->|是| E{"命中已启用的规则？"}
    E -->|是| F["在本窗口复用或创建命中的目标组"]
    E -->|否| G{"还在扩展为此标签页记录的组内？"}
    G -->|是| H["将标签页移出分组"]
    G -->|否| S
```

默认延迟为 300 毫秒，跳过固定标签页和内部页面（含 `file://`），允许移动已有分组中的标签页。关闭「移动已分组标签页」后，没有扩展管理记录的已分组标签页会留在原组。「常规设置」中还可以调整延迟、启用「始终折叠分组」和调试日志。

## 导入与导出

在「导入 / 导出 → 导入规则」中选择[示例 JSON](./auto-tab-router-history-import.json)，可追加五条公开网站规则。例如，`docs.google.com` 会归入 **Workspace**。点击「整理当前窗口」即可将规则应用到已打开的标签页。

「导出规则」会将规则和偏好设置保存为版本 1 的 JSON，模式为 `replace`。导入替换文件前请先备份现有规则。`append` 会在当前列表后追加规则。两种模式都可能应用文件中的设置。旧文件没有有效主题时，会保留当前主题。

## 隐私与权限

[扩展清单](./manifest.json)只申请 `tabs`、`tabGroups` 和 `storage` 三项权限。安装后的扩展在本地匹配标签页网址并管理原生分组，无需网站访问权限，不读取网页内容或浏览历史，也不向外部服务器发送数据。网站图标来自内置素材或首字母。

规则和偏好设置保存在 `chrome.storage.local`。当 `chrome.storage.session` 可用时，扩展会临时记录受管理的标签页 ID、分组 ID 和组名，不含网址。分享导出文件前请检查匹配内容。详见[隐私政策](./PRIVACY.md)。

### 可选的本地历史记录工具

[Python 规则生成器](./skills/generate-chrome-group-rules/SKILL.md)独立于扩展。只有希望根据浏览历史生成建议时才需要运行，它读取 Chrome History 数据库的临时副本。在已安装 Python 3.12 的 macOS 或 Linux 上，从仓库根目录执行以下命令。

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r skills/generate-chrome-group-rules/requirements.txt
python skills/generate-chrome-group-rules/scripts/chrome_history_to_rules.py \
  --days 90 --min-visits 5 --limit 80 \
  --existing-rules auto-tab-router-history-import.json \
  --output suggested-tab-rules.json
```

该命令分析最近 90 天内至少访问 5 次的域名，跳过所给文件中已列为精确域名或域名后缀的域名，最多建议 80 条规则。可用自己的导出文件替换示例文件。通过 `--profile Default` 选择用户配置，或用 `--history /path/to/History` 指定数据库。

先检查分组总数和仅有一条规则的分组数，再导入 `suggested-tab-rules.json` 追加建议。工具使用固定分类，无法判断的网站归入「其他常用」。如需重新归类已有规则并生成全量替换文件，添加 `--merge-existing --consolidate-existing`，并将输出文件名改为 `recommended-tab-rules.json`。

使用 [Codex](./AGENTS.md) 或 [Claude Code](./CLAUDE.md) 时，可让助手在本机使用 `$generate-chrome-group-rules`，仅汇报汇总数量和输出路径。请勿将浏览历史、完整网址、网页标题或私人域名发到聊天或公开 issue 中。

## 开发

- 用 `npm run dev` 启动 Vite 开发服务。测试扩展时，运行 `npm run build`，再到 `chrome://extensions` 重新加载扩展。
- 依次运行 `npm run lint`、`npm run format:check`、`npm run typecheck` 和 `npm test`。持续监听测试可用 `npm run test:watch`。
- 安装上述 Python 依赖后，运行 `python -m unittest discover -s skills/generate-chrome-group-rules/tests`。
- 用 `npm run pack` 重新构建并调用系统的 `zip` 命令生成 `dist.zip`。

[MIT 许可证](./LICENSE)
