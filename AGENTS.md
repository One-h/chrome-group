# Agent Instructions

This repository contains Auto Tab Router, a Chrome MV3 extension that routes tabs into native Chrome tab groups by URL rules.

## Common Commands

```bash
npm install
npm run build
npm test
```

Load the built extension from the `dist` directory in `chrome://extensions`.

## Generate Personalized Group Rules

Use the bundled skill when a user asks to analyze Chrome browsing history, infer useful tab groups, or generate rules for this extension:

```text
skills/generate-chrome-group-rules
```

Preferred command:

```bash
python3 skills/generate-chrome-group-rules/scripts/chrome_history_to_rules.py \
  --days 90 \
  --min-visits 5 \
  --existing-rules auto-tab-router-history-import.json \
  --output suggested-tab-rules.json
```

Keep generated groups within the script's finite taxonomy. Never use a page title,
site name, or domain as a new group-name fallback; unknown sites belong in
`其他常用`. Check the aggregate group and one-rule-group counts before handoff.

When the user wants to replace scattered existing groups, add:

```bash
--merge-existing --consolidate-existing --output recommended-tab-rules.json
```

The script copies Chrome's History SQLite database to a temporary path before reading it. Keep the analysis local. Do not paste raw browsing history, full URLs, page titles, or sensitive domains into the chat unless the user explicitly asks.

After running it, report only aggregate results: domains scanned, rules generated,
groups generated, one-rule groups, skipped existing domains, and the output path.
The user can import the generated JSON from the extension options page.

## Coding Notes

- Keep generated build artifacts such as `dist/` and `dist.zip` out of commits.
- Prefer focused changes that match the existing React/Vite/TypeScript structure.
- Run `npm run build` after code changes. Documentation-only changes do not require a build.
