---
name: generate-chrome-group-rules
description: Analyze local Chrome browsing history and generate personalized Chrome tab grouping rules. Use when the user asks Codex, Claude Code, or another coding agent to inspect Chrome/Chromium history, summarize frequently visited domains, infer useful tab group names, or produce Auto Tab Router-compatible rules JSON for import.
---

# Generate Chrome Group Rules

## Workflow

1. Keep history analysis local. Do not paste raw browsing history, full URLs, page titles, or sensitive domains into chat unless the user explicitly asks.
2. Prefer the bundled script for deterministic analysis:

```bash
python3 scripts/chrome_history_to_rules.py \
  --days 90 \
  --min-visits 5 \
  --existing-rules auto-tab-router-history-import.json \
  --output suggested-tab-rules.json
```

3. Review the script summary before presenting results. Mention only aggregate counts, generated rule count, skipped existing domains, and the output path.
4. If the user wants to import the result into Auto Tab Router, point them to the generated JSON file. Do not alter their existing rules unless they ask.

## Script Behavior

`scripts/chrome_history_to_rules.py` copies Chrome's History SQLite database to a temporary file, reads from the copy, groups visits by domain, infers group names and colors, and writes importable rules JSON:

- `version: 1`
- `rules: [...]`
- each rule uses `matchType: "domain_suffix"`

Default Chrome history locations:

- macOS: `~/Library/Application Support/Google/Chrome/<profile>/History`
- Linux: `~/.config/google-chrome/<profile>/History`
- Windows: `%LOCALAPPDATA%/Google/Chrome/User Data/<profile>/History`

Use `--history /path/to/History` for Chrome Beta, Chromium, Arc exports, or copied profiles.

## Output Guidance

When answering the user after running the script, keep it concise:

- State the number of history rows scanned and candidate domains found.
- State how many rules were generated and how many were skipped because rules already exist.
- Provide the output file path.
- Flag uncertain classifications as something the user may want to review.

Avoid including private browsing details in the final answer.
