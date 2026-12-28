# Auto Tab Router (chrome-group)

**[English](./README.md) | [简体中文](./README.zh-CN.md)**

[![Install from the Chrome Web Store](https://img.shields.io/badge/Install-Chrome_Web_Store-1A73E8?style=for-the-badge)](https://chromewebstore.google.com/detail/auto-tab-router/bodkjehljlelaoieonpokkpnhhapbhoi)
[![Install from Microsoft Edge Add-ons](https://img.shields.io/badge/Install-Microsoft_Edge_Add--ons-007C78?style=for-the-badge)](https://microsoftedge.microsoft.com/addons/detail/cniolkpdhdhgbgfdemobefkchghlppio)

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)
[![MIT License](https://img.shields.io/badge/License-MIT-38825B)](./LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6)
[![100% Local / Privacy-First](https://img.shields.io/badge/100%25_Local-Privacy--First-8B4C32)](./PRIVACY.md)

<img src="./public/icons/icon128.png" alt="Auto Tab Router" width="80" align="right">

Use URL rules to **auto organize Chrome tabs** into native **Chrome Tab Groups**. Open a GitHub repository and it goes to **Dev**. Open a page on `openai.com` and it goes to **AI**. Assign another site to a group with one click in the popup.

Auto Tab Router is a privacy-first Manifest V3 extension with local-only routing, light & dark themes, and an interface in English and Simplified Chinese.

## Install

Choose your browser and confirm the installation when prompted.

- **Chrome** — Open the [Chrome Web Store](https://chromewebstore.google.com/detail/auto-tab-router/bodkjehljlelaoieonpokkpnhhapbhoi) and click **Add to Chrome**.
- **Edge** — Open [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/cniolkpdhdhgbgfdemobefkchghlppio) and click **Get**.

### Install from source (developers)

Use Chrome 102 or later. For builds and checks, use a recent Node.js 22 release (22.13+) with npm. [CI](./.github/workflows/ci.yml) uses Node 22.

```bash
git clone https://github.com/One-h/chrome-group.git
cd chrome-group
npm ci
npm run build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the generated `dist/` directory.

### Try it after installation

Open `https://github.com/` in a new tab. On a fresh install, the default `github.com` rule creates a blue **Dev** group in English. The other starter rule sends `openai.com` to **AI**. Both include subdomains.

## One-click grouping in the popup

With **Dev** still open, visit `https://developer.mozilla.org/` in a new tab and open the extension popup. If no rule matches, click **Dev** under **Current window**. This saves an **exact domain** rule for `developer.mozilla.org` and immediately tries to move the active tab. Future visits to that host follow the same rule.

- **Choose another destination.** Click **Add to a group** to pick a group from your rules or create one, then **Save & group**. Quick creation works on unmatched HTTP(S) pages. For a match, the popup shows the winning rule and group.
- **Organize open tabs.** Click **Group window** or use the suggested shortcut `Alt+Shift+G`. Check or reassign it under **General → Manage shortcuts**. The gear menu lets you organize all windows, collapse or expand groups in this window, pause automation, or **Manage rules**.
- **Check the result.** Manual grouping works while paused and still respects tab exclusions. A saved rule can therefore leave a pinned tab in place. Totals count actual moves, removals and distinct groups receiving tabs. Running again on tabs already in place adds nothing.

## Manage rules and appearance

In the popup, open the gear menu and choose **Manage rules**. The popup and rule editor use the same colors for groups and adapt to your theme. In **General → Appearance & language**, choose **System** (default), **Light** or **Dark** and your preferred language.

- **Warm tab folders** show rules by destination in Chrome’s nine group colors. Click a folder tab to fold its rule list. Use **⋯** to toggle the group’s rules, change its color or default collapse behavior, or rename it. Confirming a merge keeps the destination’s style.
- **New rule** opens the editor. Give the rule a name, match type, pattern, priority and destination. Toggle individual rules, adjust their order in the rule menu and review conflict warnings. Use **Undo** immediately after deleting a rule or clearing all rules in **General**.
- **Presets** offers Dev, AI tools, Docs & office, and Design & media. Adding packs skips existing type-and-pattern pairs and preserves group styles.

### Try a URL

In **Rules**, press `/` to focus **Search rules or test a URL**. Type text to filter rules, or paste a full URL including `https://` to preview the winning rule without moving a tab. These examples work together. Reuse the starter GitHub rule for the second row. Your group name may differ if you installed in Chinese.

| Match type                              | Pattern                                  | Priority | Test URL                                       | Group   |
| --------------------------------------- | ---------------------------------------- | -------: | ---------------------------------------------- | ------- |
| Exact domain (`domain`)                 | `docs.github.com`                        |       20 | `https://docs.github.com/en`                   | Docs    |
| Domain and subdomains (`domain_suffix`) | `github.com`                             |       10 | `https://github.com/One-h/chrome-group`        | Dev     |
| URL contains (`url_contains`)           | `/pull/`                                 |       30 | `https://github.com/One-h/chrome-group/pull/3` | Review  |
| URL prefix (`url_prefix`)               | `https://docs.google.com/spreadsheets/`  |       20 | `https://docs.google.com/spreadsheets/d/123`   | Sheets  |
| Regular expression (`regex`)            | `^https://example[.]org/tickets/[0-9]+$` |       20 | `https://example.org/tickets/42`               | Support |

**First enabled match wins.** Higher priority goes first, then lower `order`, then earlier creation time. The pull request goes to **Review** because 30 beats 10. Exact domains match only that hostname. Enter a bare domain for suffix matching. URL text matches are case-sensitive, and regex uses JavaScript syntax without enclosing slashes.

### How a tab moves

```mermaid
flowchart TD
    A["New tab or URL change"] --> B{"Automatic grouping on?"}
    B -->|Yes| C["Wait for the configured delay"]
    B -->|No| S["Leave tab in place"]
    C --> D{"Tab eligible?"}
    M["Manual grouping"] --> D
    D -->|No| S
    D -->|Yes| E{"Any enabled rule matches?"}
    E -->|Yes| F["Use or create the winning group in this window"]
    E -->|No| G{"Still in the group recorded for this tab?"}
    G -->|Yes| H["Remove tab from group"]
    G -->|No| S
```

By default, routing waits 300 ms after a tab event, skips pinned tabs and internal pages (including `file://`), and may move already grouped tabs. Turn off **Move grouped tabs** to leave tabs without a management record in their existing groups. **General** also controls the delay, **Always collapse groups** and debug logging.

## Import and export

In **Import / Export → Import rules**, select [the sample JSON](./auto-tab-router-history-import.json) to append five public-site rules. For example, `docs.google.com` goes to **Workspace**. Use **Group window** to apply the rules to open tabs.

**Export rules** saves rules and preferences as version 1 JSON in `replace` mode. Back up your rules before importing a replacement. `append` adds rules to the current list. Both modes can apply settings from the file. Older files without a valid theme preserve your current theme.

## Privacy and permissions

The [manifest](./manifest.json) requests only `tabs`, `tabGroups` and `storage`. The installed extension matches tab URLs locally and manages native groups. It has no host permissions, reads neither page contents nor browsing history, and sends no data to external servers. Site icons use bundled artwork or initials.

Rules and preferences live in `chrome.storage.local`. When available, `chrome.storage.session` tracks managed tab IDs, group IDs and group names without URLs. Review exported patterns before sharing. See the [privacy policy](./PRIVACY.md).

### Optional local history tool

The [Python generator](./skills/generate-chrome-group-rules/SKILL.md) is separate from the extension. Run it only if you want suggestions based on a temporary copy of your Chrome History database. From the repository root on macOS or Linux, with Python 3.12 installed, run the following.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r skills/generate-chrome-group-rules/requirements.txt
python skills/generate-chrome-group-rules/scripts/chrome_history_to_rules.py \
  --days 90 --min-visits 5 --limit 80 \
  --existing-rules auto-tab-router-history-import.json \
  --output suggested-tab-rules.json
```

This checks the last 90 days for domains with at least five visits, skips domains already listed as domain or suffix patterns in the supplied file and suggests up to 80 rules. Substitute your own export for the sample. Use `--profile Default` to select a profile or `--history /path/to/History` for a specific database.

Review group and single-rule group counts, then import `suggested-tab-rules.json` to append the suggestions. The tool uses fixed categories and puts unknown sites in `其他常用`. For a full replacement that also reclassifies existing rules, add `--merge-existing --consolidate-existing` and change the output to `recommended-tab-rules.json`.

For [Codex](./AGENTS.md) or [Claude Code](./CLAUDE.md), ask the agent to use `$generate-chrome-group-rules` locally and report only aggregate counts and the output path. Keep history, URLs, titles and private domains out of chats and issues.

## Development

- Run `npm run dev` for the Vite server. To test the extension, run `npm run build` and reload it at `chrome://extensions`.
- Run `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm test`. For watch mode use `npm run test:watch`.
- With the Python dependencies above installed, run `python -m unittest discover -s skills/generate-chrome-group-rules/tests`.
- Run `npm run pack` to rebuild and create `dist.zip` using the system `zip` command.

[MIT License](./LICENSE)
