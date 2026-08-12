---
name: generate-chrome-group-rules
description: Analyze local Chrome browsing history and generate personalized Chrome tab grouping rules. Use when the user asks Codex, Claude Code, or another coding agent to inspect Chrome/Chromium history, summarize frequently visited domains, infer useful tab group names, or produce Auto Tab Router-compatible rules JSON for import.
---

# Generate Chrome Group Rules

## Workflow

1. Keep history analysis local. Do not paste raw browsing history, full URLs, page titles, or sensitive domains into chat unless the user explicitly asks.
2. Prefer the bundled script for deterministic analysis:

```bash
python3 -m pip install -r skills/generate-chrome-group-rules/requirements.txt
```

```bash
python3 scripts/chrome_history_to_rules.py \
  --days 90 \
  --min-visits 5 \
  --existing-rules auto-tab-router-history-import.json \
  --output suggested-tab-rules.json
```

3. Keep the group taxonomy compact. Never derive `groupName` from a page title, site name, or individual domain. Match each rule into the finite `CATEGORY_RULES` taxonomy; put uncertain sites in `其他常用` instead of creating another group.
4. Review `groups_generated`, `single_rule_groups`, `groups_total`, and `single_rule_groups_total` in the script summary. A large count of one-rule groups is a failed result: adjust the taxonomy or consolidate the baseline before handing it off.
5. If the user says their current groups are scattered, generate a full replacement that reclassifies both existing and new rules:

```bash
python3 scripts/chrome_history_to_rules.py \
  --days 90 \
  --min-visits 5 \
  --existing-rules auto-tab-router-history-import.json \
  --merge-existing \
  --consolidate-existing \
  --output recommended-tab-rules.json
```

6. If the user wants to import the result into Auto Tab Router, point them to the generated JSON file. Do not replace their existing rules unless they ask.

## Script Behavior

`scripts/chrome_history_to_rules.py` copies Chrome's History SQLite database to a temporary file, reads from the copy, groups visits by domain, infers group names and colors, and writes importable rules JSON:

- `version: 1`
- `mode: "append"` for incremental suggestions; `mode: "replace"` with `--merge-existing`
- `--consolidate-existing` applies the same compact taxonomy to merged baseline rules
- unknown domains fall back to the shared `其他常用` group; they never create per-site groups
- summaries include group and one-rule-group counts for both generated and final output rules
- `rules: [...]`
- each rule uses `matchType: "domain_suffix"`
- registrable domains are resolved with the Public Suffix List, including private suffixes
- the output summary intentionally omits the local History database path

Default Chrome history locations:

- macOS: `~/Library/Application Support/Google/Chrome/<profile>/History`
- Linux: `~/.config/google-chrome/<profile>/History`
- Windows: `%LOCALAPPDATA%/Google/Chrome/User Data/<profile>/History`

Use `--history /path/to/History` for Chrome Beta, Chromium, Arc exports, or copied profiles.

## Output Guidance

When answering the user after running the script, keep it concise:

- State the number of history rows scanned and candidate domains found.
- State how many rules were generated and how many were skipped because rules already exist.
- State the total group count and one-rule-group count so the user can judge whether the result is compact.
- Provide the output file path.
- Flag uncertain classifications as something the user may want to review.

Avoid including private browsing details in the final answer.
