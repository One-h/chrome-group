# Auto Tab Router Privacy Policy

Auto Tab Router runs 100% locally in your browser. The extension does not collect or store your browsing history or send any data to external servers.

## How the extension uses tab information

The extension reads a tab’s URL only to match it against your routing rules. It checks the tab’s window, pinned status and group membership to apply your preferences and organize tabs using Chrome’s native tab groups. It does not read page contents or access Chrome’s browsing history.

## What stays on your device

- **Local storage** (`chrome.storage.local`) holds your rules and preferences, including URL patterns you enter or import. You can edit or delete rules in the options page.
- **Session storage** (`chrome.storage.session`), when available, temporarily links managed tab IDs to group IDs and names. These records contain no tab URLs. Chrome clears session storage when the browser restarts.
- **Import and export** use local JSON files you choose to open or save. Exports include rules and preferences. Review them before sharing.

This policy covers the installed extension. The optional command-line tool in the source repository that generates rules from local browsing history is separate. It is neither bundled with nor run by the extension.

For privacy questions, contact us through [GitHub Issues](https://github.com/One-h/chrome-group/issues). Please omit private URLs and other sensitive information from public reports.

---

# Auto Tab Router 隐私政策

Auto Tab Router 100% 在您的浏览器本地运行。扩展不收集或存储浏览历史，也不向任何外部服务器发送数据。

## 标签页信息的用途

扩展读取标签页网址，仅用于在本地匹配您的自定义路由规则。扩展会检查标签页所在的窗口、固定状态和所属分组，以便按照您的偏好使用 Chrome 原生标签页分组功能。扩展不读取网页内容，也不访问 Chrome 的浏览历史记录。

## 设备上保留的数据

- **本地存储**（`chrome.storage.local`）保存规则和偏好设置，包括您输入或导入的网址匹配模式。您可以在选项页编辑或删除规则。
- **会话存储**（`chrome.storage.session`）可用时，扩展会临时记录受管理的标签页 ID 及对应的分组 ID 和名称。这些记录不包含标签页网址。浏览器重启时，Chrome 会清空会话存储。
- **导入和导出**使用您选择打开或保存的本地 JSON 文件。导出文件包含规则和偏好设置，请在分享前检查内容。

本政策适用于已安装的扩展。源码仓库另有一个可选的命令行工具，可根据本地浏览历史生成规则。扩展安装包不包含该工具，扩展也不会运行它。

如有隐私问题，请通过 [GitHub Issues](https://github.com/One-h/chrome-group/issues) 联系我们。请勿在公开反馈中提供私人网址或其他敏感信息。
