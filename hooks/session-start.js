#!/usr/bin/env node
// Arnold session start (Claude Code + Codex "SessionStart" hook).
// Prints the active mode and the Arnold rules; hook stdout becomes session context.

const fs = require('fs');
const path = require('path');
const { getMode } = require('./stop-gate');

const mode = getMode(process.cwd());
if (mode !== 'off') {
  const skill = fs.readFileSync(path.join(__dirname, '..', 'skills', 'arnold', 'SKILL.md'), 'utf8');
  const rules = skill.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n*/, '').trim();
  const gate = mode === 'warmup' ? 'stop hook warns only' : 'stop hook blocks "done" without proof';
  process.stdout.write(`ARNOLD MODE ACTIVE: ${mode} (${gate}). No ego lifts. No fake reps. No "done" without proof.\n\n${rules}\n`);
}
