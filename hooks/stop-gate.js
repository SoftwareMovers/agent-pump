#!/usr/bin/env node
// Arnold stop gate (Claude Code + Codex "Stop" hook).
// Reads the hook JSON on stdin. A turn that changed files or claims "done"
// must end with a valid ARNOLD REPORT, or it is sent back (pump/olympia) or
// warned (warmup). After the retry cap it lets the agent stop and tells the human.

const fs = require('fs');
const os = require('os');
const path = require('path');

const MODES = ['warmup', 'pump', 'olympia', 'off'];
const VERDICTS = ['DONE', 'DONE WITH GAPS', 'FAILED'];
const FIELDS = ['Asked', 'Done', 'Evidence', 'Skipped', 'Failed', 'Check', 'Verdict'];
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'apply_patch']);

// shortcut: phrase heuristics, not a model judge; olympia's LLM reviewer can replace these when it lands.
const CLAIM_RE = /\b(?:i(?:'ve| have)|it(?:'s| is)|now|all|is|are|everything(?:'s| is)?)\s+(?:done|fixed|complete|completed|implemented|resolved|working|passing)\b|\btests?\s+(?:now\s+)?pass(?:es)?\b|\bshould\s+(?:now\s+)?work\b|\ball\s+(?:tests|checks)\s+pass|^\s*(?:done|fixed)[.!]/im;
const OUTPUT_RE = /```|`[^`\n]+`|^\s*[$>]\s|\bexit(?:ed)?\s+(?:code\s+)?\d+|\b\d+\s+(?:passed|passing|failed|failing|tests?|specs?|ok)\b/im;
const EMPTY_RE = /^(?:none|n\/a|na|-|tbd|todo|<.*>)?\.?$/i;
const EXCUSES = [
  ['should work', /\bshould\s+(?:now\s+)?(?:work|be fine)\b/i],
  ['pre-existing issue', /\bpre-?existing\b/i],
  ['flaky test', /\bflak(?:y|iness)\b/i],
  ['environment issue', /\benvironment(?:al)?\s+(?:issue|problem)\b/i],
  ['done with stubs', /\b(?:TODO|FIXME|placeholder|left as an exercise)\b/],
];

function getMode(cwd) {
  const env = String(process.env.STOPWHINING_MODE || '').trim().toLowerCase();
  if (MODES.includes(env)) return env;
  try {
    const first = fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8').split('\n', 1)[0];
    const m = first.match(/stopwhining-mode:\s*([a-z]+)/i);
    if (m && MODES.includes(m[1].toLowerCase())) return m[1].toLowerCase();
  } catch (e) { /* no AGENTS.md: default */ }
  return 'pump';
}

// This turn's assistant text and whether it edited files, from the Claude Code transcript.
function readTurn(transcriptPath) {
  const turn = { text: '', changed: false };
  let lines;
  try { lines = fs.readFileSync(transcriptPath, 'utf8').split('\n'); } catch (e) { return turn; }
  const texts = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry;
    try { entry = JSON.parse(lines[i]); } catch (e) { continue; }
    const content = entry && entry.message && entry.message.content;
    if (entry.type === 'user') {
      const isPrompt = typeof content === 'string' || (Array.isArray(content) && content.some(b => b.type === 'text'));
      if (isPrompt) break;
      continue;
    }
    if (entry.type !== 'assistant' || !Array.isArray(content)) continue;
    for (const block of content) {
      if (block.type === 'text') texts.unshift(block.text);
      if (block.type === 'tool_use' && EDIT_TOOLS.has(block.name)) turn.changed = true;
    }
  }
  turn.text = texts.join('\n');
  return turn;
}

function parseReport(text) {
  const at = text.lastIndexOf('## ARNOLD REPORT');
  if (at < 0) return null;
  const report = {};
  let field = null;
  for (const line of text.slice(at).split('\n').slice(1)) {
    const m = line.match(/^\s*([A-Za-z]+):\s*(.*)$/);
    if (m && FIELDS.includes(m[1])) { field = m[1]; report[field] = m[2]; continue; }
    if (/^#{1,6}\s/.test(line)) break;
    if (field) report[field] += '\n' + line;
  }
  for (const k of Object.keys(report)) report[k] = report[k].replace(/```\s*$/, '').trim();
  return report;
}

const isEmpty = v => !v || EMPTY_RE.test(v.trim());

function checkReport(report) {
  if (!report) return ['No ARNOLD REPORT block. You changed files or claimed done.'];
  const problems = [];
  const verdict = (report.Verdict || '').replace(/[*_`]/g, '').trim().toUpperCase();
  if (!VERDICTS.includes(verdict)) problems.push('Verdict must be DONE, DONE WITH GAPS or FAILED.');
  if (verdict === 'DONE' || verdict === 'DONE WITH GAPS') {
    if (isEmpty(report.Evidence)) problems.push('Evidence is empty. Paste the commands you ran and their result lines.');
    else if (!OUTPUT_RE.test(report.Evidence)) problems.push('Evidence describes the run but shows none. Paste the command and its output.');
  }
  if (verdict === 'DONE WITH GAPS' && isEmpty(report.Skipped)) problems.push('DONE WITH GAPS needs a Skipped line that names the gaps.');
  if (verdict === 'FAILED' && isEmpty(report.Failed)) problems.push('FAILED needs a Failed line: what broke and what you tried.');
  return problems;
}

function statePath(sessionId) {
  const base = process.env.CLAUDE_PLUGIN_DATA || process.env.PLUGIN_DATA || path.join(os.homedir(), '.config', 'stop-whining');
  return path.join(base, 'sessions', String(sessionId || 'default').replace(/[^\w-]/g, '_') + '.json');
}

function loadState(file) {
  try { return { blocks: 0, challenged: [], ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
  catch (e) { return { blocks: 0, challenged: [] }; }
}

function saveState(file, state) {
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(state)); }
  catch (e) { process.stderr.write(`stop-whining: could not save retry count: ${e.message}\n`); }
}

// Pure decision: returns the hook output object, or null to let the agent stop silently.
function decide(input, env = {}) {
  const mode = env.mode || getMode(input.cwd || process.cwd());
  if (mode === 'off') return { output: null, state: env.state };
  const cap = env.cap || 3;
  const state = env.state || { blocks: 0, challenged: [] };
  const turn = input.transcript_path ? readTurn(input.transcript_path) : { text: '', changed: false };
  const text = input.last_assistant_message || turn.text;
  const report = parseReport(text);

  if (!report && !turn.changed && !CLAIM_RE.test(text)) return { output: null, state };

  const problems = checkReport(report);
  if (mode === 'olympia' && report && !problems.length) {
    for (const [name, re] of EXCUSES) {
      if (re.test(text) && !state.challenged.includes(name)) {
        problems.push(`Named excuse "${name}". Prove it with pasted output, or take it out.`);
        state.challenged.push(name);
      }
    }
  }

  if (!problems.length) return { output: null, state: { ...state, blocks: 0 } };
  if (mode === 'warmup') return { output: { systemMessage: 'Arnold (warmup): ' + problems.join(' ') }, state };

  if (state.blocks >= cap) {
    return {
      output: { systemMessage: `Arnold: out of retries (${cap}). Stopped without a valid report. A human must check this work.` },
      state: { ...state, blocks: 0 },
    };
  }
  const blocks = state.blocks + 1;
  return {
    output: {
      decision: 'block',
      reason: `Arnold: no proof, no done. ${problems.join(' ')} Run the check, paste the output, and end with the ARNOLD REPORT block. Can't prove it? Say so with Verdict: FAILED. Attempt ${blocks} of ${cap}.`,
    },
    state: { ...state, blocks },
  };
}

function main() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', c => { raw += c; });
  process.stdin.on('end', () => {
    let input = {};
    try { input = JSON.parse(raw || '{}'); } catch (e) {
      process.stderr.write(`stop-whining: bad hook input, letting the agent stop: ${e.message}\n`);
      return;
    }
    const file = statePath(input.session_id);
    const cap = Number(process.env.STOPWHINING_RETRIES) || 3;
    const { output, state } = decide(input, { state: loadState(file), cap });
    if (state) saveState(file, state);
    if (output) process.stdout.write(JSON.stringify(output));
  });
}

if (require.main === module) main();
module.exports = { getMode, parseReport, checkReport, readTurn, decide };
