# Contributing

1. Change `skills/arnold/SKILL.md` first. It is the source of truth.
2. Carry the change into `AGENTS.md` (the compact copy), then `.github/copilot-instructions.md` (AGENTS.md without line 1 and the closing note).
3. Run `npm test`. It runs `scripts/check-rule-copies.js` and the hook tests.

Every other file is a copy or a loader. Keep the rules plain: voice lives in the README and the report header, not in the logic.

Arnold rules apply to your pull request too. End the description with an ARNOLD REPORT.
