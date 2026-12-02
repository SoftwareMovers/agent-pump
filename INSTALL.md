# Install

## Any agent (rules only)

Copy `AGENTS.md` into your project root. Agents that read `AGENTS.md` (Codex, Cursor, Copilot, Windsurf, Cline and more) follow the rules. This is guidance, not a gate.

GitHub Copilot: copy `.github/copilot-instructions.md` into your repo's `.github/` folder.

Set the mode on line 1 of `AGENTS.md`:

```
<!-- agentpump-mode: pump -->
```

`warmup`, `pump` (default), `olympia` or `off`. The `AGENTPUMP_MODE` environment variable wins over the file.

## Claude Code (rules + stop gate)

Needs Node 18+ on the PATH.

```
/plugin marketplace add softwaremovers/agent-pump
/plugin install agent-pump@agent-pump
```

The plugin adds two hooks: `SessionStart` loads the rules, `Stop` runs the evidence gate. Retry counts live in the plugin data folder, per session, so a restart does not reset them.

## Codex (rules + stop gate)

Needs Node 18+ on the PATH. Install the plugin from this repo; `.codex-plugin/plugin.json` points Codex at `skills/` and `hooks/hooks.json`.

## Settings

| Variable | Default | What it does |
|----------|---------|--------------|
| `AGENTPUMP_MODE` | `pump` | Mode. Wins over line 1 of `AGENTS.md`. |
| `AGENTPUMP_RETRIES` | `3` | Blocks before the agent may stop and a human is told. |

## Uninstall

Delete `AGENTS.md`, or `/plugin uninstall agent-pump`.
