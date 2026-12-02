# Install

## Any agent (rules only)

Copy `AGENTS.md` into your project root. Agents that read `AGENTS.md` (Codex, Cursor, Copilot, Windsurf, Cline and more) follow the rules. This is guidance, not a gate.

GitHub Copilot: copy `.github/copilot-instructions.md` into your repo's `.github/` folder.

Set the mode on line 1 of `AGENTS.md`:

```
<!-- stopwhining-mode: pump -->
```

`warmup`, `pump` (default), `olympia` or `off`. The `STOPWHINING_MODE` environment variable wins over the file.

## Claude Code (rules + stop gate)

Needs Node 18+ on the PATH.

```
/plugin marketplace add softwaremovers/stop-whining
/plugin install stop-whining@stop-whining
```

The plugin adds two hooks: `SessionStart` loads the rules, `Stop` runs the evidence gate. Retry counts live in the plugin data folder, per session, so a restart does not reset them.

## Codex (rules + stop gate)

Needs Node 18+ on the PATH. Install the plugin from this repo; `.codex-plugin/plugin.json` points Codex at `skills/` and `hooks/hooks.json`.

## Settings

| Variable | Default | What it does |
|----------|---------|--------------|
| `STOPWHINING_MODE` | `pump` | Mode. Wins over line 1 of `AGENTS.md`. |
| `STOPWHINING_RETRIES` | `3` | Blocks before the agent may stop and a human is told. |

## Uninstall

Delete `AGENTS.md`, or `/plugin uninstall stop-whining`.
