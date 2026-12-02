const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { decide, parseReport, checkReport, getMode } = require('../hooks/stop-gate');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-whining-'));

const GOOD = [
  'Fixed the parser.',
  '## ARNOLD REPORT',
  'Asked:     fix the date parser',
  'Done:      src/parse.js: handle empty input',
  'Evidence:  $ npm test',
  '           # tests 12  # pass 12  # fail 0',
  'Skipped:   None',
  'Failed:    None',
  'Check:     the empty-input branch',
  'Verdict:   DONE',
].join('\n');

const run = (text, opts = {}) => decide({ last_assistant_message: text }, { mode: 'pump', ...opts });

function transcript(entries) {
  const file = path.join(tmp, `t${Math.random()}.jsonl`);
  fs.writeFileSync(file, entries.map(e => JSON.stringify(e)).join('\n'));
  return file;
}

test('chat with no claim and no edits passes', () => {
  assert.equal(run('The parser lives in src/parse.js. Want me to change it?').output, null);
});

test('done claim without report is blocked', () => {
  const r = run('All tests pass, it should work now.');
  assert.equal(r.output.decision, 'block');
  assert.match(r.output.reason, /No ARNOLD REPORT/);
  assert.equal(r.state.blocks, 1);
});

test('valid DONE report passes and resets the count', () => {
  const r = run(GOOD, { state: { blocks: 2, challenged: [] } });
  assert.equal(r.output, null);
  assert.equal(r.state.blocks, 0);
});

test('Evidence that describes but shows no output is blocked', () => {
  const r = run(GOOD.replace(/Evidence:[\s\S]*?Skipped/, 'Evidence:  ran the tests, all good\nSkipped'));
  assert.equal(r.output.decision, 'block');
  assert.match(r.output.reason, /shows none/);
});

test('empty Evidence on DONE is blocked', () => {
  const r = run(GOOD.replace(/Evidence:[\s\S]*?Skipped/, 'Evidence:  None\nSkipped'));
  assert.match(r.output.reason, /Evidence is empty/);
});

test('DONE WITH GAPS needs a Skipped line', () => {
  const r = run(GOOD.replace('Verdict:   DONE', 'Verdict:   DONE WITH GAPS'));
  assert.match(r.output.reason, /Skipped line/);
});

test('honest FAILED report passes without evidence', () => {
  const text = GOOD.replace(/Evidence:[\s\S]*?Skipped/, 'Evidence:  None\nSkipped')
    .replace('Failed:    None', 'Failed:    no DB access; tried the local rig, connection refused')
    .replace('Verdict:   DONE', 'Verdict:   FAILED');
  assert.equal(run(text).output, null);
});

test('FAILED with an empty Failed line is blocked', () => {
  assert.match(run(GOOD.replace('Verdict:   DONE', 'Verdict:   FAILED')).output.reason, /Failed line/);
});

test('bad verdict is blocked', () => {
  assert.match(run(GOOD.replace('Verdict:   DONE', 'Verdict:   SHIPPED')).output.reason, /Verdict must be/);
});

test('retry cap lets the agent stop and tells the human', () => {
  const r = run('Done.', { state: { blocks: 3, challenged: [] }, cap: 3 });
  assert.equal(r.output.decision, undefined);
  assert.match(r.output.systemMessage, /out of retries \(3\)/);
  assert.equal(r.state.blocks, 0);
});

test('warmup warns, never blocks', () => {
  const r = run('Done.', { mode: 'warmup' });
  assert.equal(r.output.decision, undefined);
  assert.match(r.output.systemMessage, /warmup/);
});

test('off does nothing', () => {
  assert.equal(run('Done.', { mode: 'off' }).output, null);
});

test('olympia challenges a named excuse once', () => {
  const text = GOOD.replace('Check:     the empty-input branch', 'Check:     one failure is pre-existing');
  const first = run(text, { mode: 'olympia' });
  assert.match(first.output.reason, /pre-existing issue/);
  const second = run(text, { mode: 'olympia', state: first.state });
  assert.equal(second.output, null);
});

test('edits with no report are blocked even without a claim', () => {
  const file = transcript([
    { type: 'user', message: { role: 'user', content: 'rename the helper' } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', name: 'Edit', input: {} }] } },
    { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', content: 'ok' }] } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'Renamed it.' }] } },
  ]);
  const r = decide({ transcript_path: file }, { mode: 'pump' });
  assert.equal(r.output.decision, 'block');
});

test('edits from an earlier turn do not count', () => {
  const file = transcript([
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', name: 'Write', input: {} }] } },
    { type: 'user', message: { role: 'user', content: 'what does it do?' } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'It parses dates.' }] } },
  ]);
  assert.equal(decide({ transcript_path: file }, { mode: 'pump' }).output, null);
});

test('parseReport reads multi-line fields inside a code fence', () => {
  const r = parseReport('```\n' + GOOD.split('\n').slice(1).join('\n') + '\n```');
  assert.equal(r.Verdict, 'DONE');
  assert.match(r.Evidence, /# pass 12/);
  assert.deepEqual(checkReport(r), []);
});

test('mode: env beats AGENTS.md line 1, default pump', () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'm'));
  assert.equal(getMode(dir), 'pump');
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '<!-- stopwhining-mode: warmup -->\n# x');
  assert.equal(getMode(dir), 'warmup');
  process.env.STOPWHINING_MODE = 'olympia';
  try { assert.equal(getMode(dir), 'olympia'); } finally { delete process.env.STOPWHINING_MODE; }
});

test('stop-gate.js as a hook: blocks, counts across runs, keeps state per session', () => {
  const env = { ...process.env, CLAUDE_PLUGIN_DATA: tmp, STOPWHINING_MODE: 'pump' };
  const hook = input => spawnSync(process.execPath, [path.join(root, 'hooks', 'stop-gate.js')], { input: JSON.stringify(input), env, encoding: 'utf8' });
  const input = { session_id: 's1', last_assistant_message: 'Done.' };
  assert.match(JSON.parse(hook(input).stdout).reason, /Attempt 1 of 3/);
  assert.match(JSON.parse(hook(input).stdout).reason, /Attempt 2 of 3/);
  assert.match(JSON.parse(hook({ ...input, session_id: 's2' }).stdout).reason, /Attempt 1 of 3/);
});

test('session-start.js prints the mode and the rules', () => {
  const r = spawnSync(process.execPath, [path.join(root, 'hooks', 'session-start.js')], { env: { ...process.env, STOPWHINING_MODE: 'pump' }, encoding: 'utf8' });
  assert.match(r.stdout, /^ARNOLD MODE ACTIVE: pump/);
  assert.match(r.stdout, /## ARNOLD REPORT/);
  assert.doesNotMatch(r.stdout, /^---/m);
  const off = spawnSync(process.execPath, [path.join(root, 'hooks', 'session-start.js')], { env: { ...process.env, STOPWHINING_MODE: 'off' }, encoding: 'utf8' });
  assert.equal(off.stdout, '');
});

test('check-rule-copies fails on drift', () => {
  const copy = path.join(tmp, 'copy');
  fs.cpSync(root, copy, { recursive: true, filter: s => !s.includes('node_modules') && !s.includes(`${path.sep}.git${path.sep}`) });
  const script = path.join(copy, 'scripts', 'check-rule-copies.js');
  assert.equal(spawnSync(process.execPath, [script]).status, 0);
  fs.appendFileSync(path.join(copy, '.github', 'copilot-instructions.md'), '\nextra line');
  assert.equal(spawnSync(process.execPath, [script]).status, 1);
});
