# Claude Code Instructions

This repo is a Chrome extension named Auto Tab Router. It automatically moves tabs into Chrome native tab groups using configurable URL rules.

## Development

Use these commands:

```bash
npm install
npm run build
npm test
```

The extension is loaded from `dist` after `npm run build`.

## Chrome History Rule Generation

When asked to generate personal grouping rules from browsing history, use the repository skill at:

```text
skills/generate-chrome-group-rules
```

Run:

```bash
python3 skills/generate-chrome-group-rules/scripts/chrome_history_to_rules.py \
  --days 90 \
  --min-visits 5 \
  --existing-rules auto-tab-router-history-import.json \
  --output suggested-tab-rules.json
```

Useful options:

- `--profile Default` for a Chrome profile name
- `--history /path/to/History` for a copied or non-default browser history database
- `--limit 80` to cap generated rules
- `--merge-existing --consolidate-existing` to replace scattered baseline groups with the compact taxonomy

Never create a group from a page title, site name, or individual domain. Use the
finite taxonomy in the script and send uncertain sites to `其他常用`. Check the
group and one-rule-group counts before presenting the result.

Privacy rule: keep history analysis local. Do not print or summarize raw browsing history, full URLs, page titles, or sensitive domains unless explicitly requested. In normal responses, mention only aggregate counts, including group counts, and the generated file path.

The generated `suggested-tab-rules.json` can be imported from the extension options page with the "导入规则" button.
