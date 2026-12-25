# Auto Tab Router

Auto Tab Router 是一个 Chrome 扩展，用规则把标签页自动移动到原生 Tab Group 中。规则可以按域名、URL 前缀、URL 包含内容或正则匹配，并指定分组名称、颜色、折叠状态和优先级。

## 功能

- 根据 URL 规则自动归类标签页，支持跟随系统、浅色、深色三种主题
- 从弹窗为当前网站新增精确域名规则，选择已有分组或创建新分组
- 在规则管理页按需添加开发、AI 工具、文档办公、设计与媒体预设，跳过匹配类型和内容相同的规则
- 使用 Alt+Shift+G 整理当前窗口，可在常规设置中打开 Chrome 快捷键管理页
- 暂停自动分组后仍可手动整理当前或全部窗口。统计只计实际移入、移出的标签页及接收标签页的目标组，已在目标组的标签页不重复计数
- 支持 Chrome 原生 Tab Group 名称、颜色和折叠状态
- 支持规则启用/禁用、优先级排序和导入导出
- 支持中文/English 切换，语言设置在选项页和弹窗间同步
- 支持一键清空全部规则，并可立即撤销
- 支持显式匹配顺序、规则搜索、冲突提示和 URL 命中预览
- 支持全局开关、忽略 pinned tabs、移动已分组 tabs、调试日志等设置
- 选项页按分组名分类展示规则，便于维护大量规则
- URL 不再匹配时，只会自动移出本扩展曾管理的分组，不影响手动分组

## 开发

安装依赖：

```bash
npm install
```

启动开发服务：

```bash
npm run dev
```

构建扩展：

```bash
npm run build
```

运行测试：

```bash
npm test
```

## 在 Chrome 中加载

1. 执行 `npm run build`
2. 打开 Chrome 扩展管理页：`chrome://extensions`
3. 打开「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择项目生成的 `dist` 目录

## 规则匹配类型

- `domain`: 精确匹配 hostname
- `domain_suffix`: 匹配域名后缀，例如 `github.com`
- `url_contains`: URL 中包含指定文本
- `url_prefix`: URL 以指定文本开头
- `regex`: 使用正则表达式匹配完整 URL

当多个规则匹配同一个 URL 时，优先级更高的规则先匹配；优先级相同则保留原规则顺序。

## 规则导入

项目中包含一个示例导入文件：

```text
auto-tab-router-history-import.json
```

可以在扩展选项页中点击「导入规则」导入该 JSON 文件。

## 根据自己的浏览历史生成规则

仓库内置了一个 agent skill：

```text
skills/generate-chrome-group-rules
```

它可以读取本机 Chrome 浏览历史，统计常访问域名，推断适合自己的分组名称和颜色，并生成 Auto Tab Router 可导入的规则 JSON。脚本会先把 Chrome History SQLite 数据库复制到临时目录再读取，不会直接修改浏览器数据。

生成器使用有限的紧凑分类体系，不会用网页标题、站点名或域名临时创建新分组；无法确定分类的站点统一进入「其他常用」。输出摘要会显示分组数和仅含一条规则的分组数，方便检查规则是否过于零散。

直接运行：

```bash
python3 -m pip install -r skills/generate-chrome-group-rules/requirements.txt

python3 skills/generate-chrome-group-rules/scripts/chrome_history_to_rules.py \
  --days 90 \
  --min-visits 5 \
  --existing-rules auto-tab-router-history-import.json \
  --output suggested-tab-rules.json
```

常用参数：

- `--days 90`: 分析最近 90 天浏览记录
- `--min-visits 5`: 至少访问 5 次的域名才生成规则
- `--limit 80`: 最多生成 80 条规则
- `--profile Default`: 使用 Chrome 的 `Default` profile
- `--history /path/to/History`: 手动指定 Chrome/Chromium History 数据库
- `--existing-rules auto-tab-router-history-import.json`: 跳过已有规则中的域名
- `--output suggested-tab-rules.json`: 输出可导入的规则文件
- `--merge-existing --consolidate-existing`: 将已有规则和新规则一起重新归入紧凑分类，并生成全量替换文件

生成后，在扩展选项页点击「导入规则」，选择 `suggested-tab-rules.json` 即可。

### 使用 Codex 或 Claude Code

也可以让 coding agent 代为运行和解释结果：

```text
Use $generate-chrome-group-rules in this repository to analyze my local Chrome browsing history and generate Auto Tab Router rules.
```

给 agent 的注意事项已经写在仓库根目录：

- `AGENTS.md`: Codex / 通用 agent 使用说明
- `CLAUDE.md`: Claude Code 使用说明

隐私提醒：默认只应该汇总输出扫描数量、生成规则数量和输出文件路径；不要把原始浏览历史、完整 URL、页面标题或敏感域名贴到对话里。
