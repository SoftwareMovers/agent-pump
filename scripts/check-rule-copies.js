#!/usr/bin/env node
// SKILL.md is the source of truth. AGENTS.md is its compact copy; the other files copy AGENTS.md.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n').trim();

const agents = read('AGENTS.md');
// AGENTS.md minus its mode line and closing note = the body every copy must match.
const body = agents.replace(/^<!--.*-->\n/, '').replace(/\n\n\(Yes, this file also applies[\s\S]*?\)$/, '').trim();

const copies = ['.github/copilot-instructions.md'];
let failed = false;
for (const p of copies) {
  if (read(p) !== body) { console.error(`${p} drifted from AGENTS.md`); failed = true; }
}

if (!/^<!-- stopwhining-mode: (warmup|pump|olympia|off) -->$/.test(agents.split('\n', 1)[0])) {
  console.error('AGENTS.md line 1 must be <!-- stopwhining-mode: <mode> -->'); failed = true;
}

// SKILL.md is longer, so pin the load-bearing phrases in both instead of byte-comparing.
const INVARIANTS = [
  'No "done" without proof',
  'Failure is allowed. Hiding it isn\'t.',
  '"Should work"', '"Pre-existing issue"', '"Flaky test"', '"Done" with stubs',
  'Silent scope cut', '"Environment issue"', '"Tests pass"',
  'Retry cap: 3 attempts',
  'Never edit, skip or delete a test just to turn it green',
  '"I don\'t know" is a valid answer',
  '## ARNOLD REPORT',
  'Verdict:   DONE | DONE WITH GAPS | FAILED',
];
const skill = read('skills/arnold/SKILL.md');
for (const phrase of INVARIANTS) {
  for (const [label, text] of [['skills/arnold/SKILL.md', skill], ['AGENTS.md', agents]]) {
    if (!text.includes(phrase)) { console.error(`${label} is missing rule invariant: ${phrase}`); failed = true; }
  }
}

if (failed) { console.error('Change skills/arnold/SKILL.md first, then AGENTS.md, then the copies.'); process.exit(1); }
console.log(`Rule copies match AGENTS.md; ${INVARIANTS.length} invariants present in SKILL.md and AGENTS.md.`);
