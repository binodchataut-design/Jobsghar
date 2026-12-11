# Blog Topic Reference Files (`agents/references/`)

Paste official primary source material (such as a Lok Sewa syllabus, exam notice, bank vacancy circular, Labour Act excerpt, or PPMO guideline) into a markdown file named `<topic-slug>.md` in this folder.

The blog agent **always checks this folder first** before fetching `reference_urls`.

## Format

```markdown
Source: https://psc.gov.np/example-official-page
Title: Public Service Commission — Section Officer Syllabus
Checked: 2026-12-11

Paste the official text, syllabus papers, marks breakdown, age limits, fees, or legal rules below.
```

- `Source:` (optional but recommended) — official URL to cite under `## Sources`.
- `Title:` (optional) — human-readable title for the source link.
- `Checked:` (optional) — `YYYY-MM-DD` date you verified the text (defaults to today, Nepal time).
- Topics with neither a local reference file here nor a verified topic-specific page in `agents/sources.yaml` are automatically skipped and listed under **Needs source material** in the run report.
