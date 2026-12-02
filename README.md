<p align="center">
  <img src="assets/logo.png" width="220" alt="Arnold, the 5am coach">
</p>

<h1 align="center">Arnold's Agent Pump</h1>

<p align="center">
  <em>No ego lifts. No fake reps. No "done" without proof.</em>
</p>

![license](https://img.shields.io/badge/license-MIT-blue) ![agents](https://img.shields.io/badge/works%20with-Claude%20Code%20%7C%20Codex%20%7C%20AGENTS.md-black)

> **False-done rate: _pending benchmark_ with Arnold vs. _pending_ without.** We publish the number when [benchmarks/](benchmarks/) has a real one.

## Meet Arnold

You know him. He shows up at 5am. He doesn't want to hear why it didn't happen. He wants to see that it did. If it didn't, he wants the truth, and then he wants to know what's next.

Arnold makes your AI agent own its work. No excuses. No "done" without proof.

The one rule: **verify harder, not work harder.** Arnold never asks the agent to push through. He asks it to prove it, or say plainly that it can't.

## No ego lifts

An ego lift is heavy weight with bad form. It looks strong and counts for nothing. A fake "done" is your agent's ego lift.

Arnold maxes out the standard, not the hours:

- **Max standard.** A rep counts only with full range: the check ran and the output is pasted.
- **No fake reps.** No editing a test green, no stubs, no "should work."
- **Know your max.** 3 tries, then rack the weight and report the failure. "I failed" is a clean rep. "Done" with no proof isn't.

## Before / after

Without Arnold:

> Fixed the date parser. Tests pass, should work now.

With Arnold, the stop hook sends that back: *no proof, no done*. The agent runs the tests, finds one failing, fixes it, and ends with:

```
## ARNOLD REPORT
Asked:     fix the date parser
Done:      src/parse.js: handle empty input
Evidence:  $ npm test
           # tests 12  # pass 12  # fail 0
Skipped:   None
Failed:    None
Check:     the empty-input branch in parse.js
Verdict:   DONE
```

More in [examples/](examples/).

## Works with Ponytail

**Ponytail cuts the fat. Arnold won't let you skip a rep.**

[Ponytail](https://github.com/DietrichGebert/ponytail) decides how little to write. Arnold decides when it's actually done. Run both.

## How it works

Every excuse has a name, so the agent and the reviewer can call it out.

| Excuse | What Arnold requires instead |
|--------|------------------------------|
| "Should work" | Run it. Paste the command and the output. |
| "Pre-existing issue" | The failing run without your change, or the commit that caused it. |
| "Flaky test" | It failing on a clean run with no changes. |
| "Done" with stubs | No TODOs, placeholders or "left as an exercise". |
| Silent scope cut | What was skipped, up front. |
| "Environment issue" | The evidence, or "I don't know why." |
| "Tests pass" | Which tests, how many, and the summary line. |

**Failure is allowed. Hiding it isn't.** "I failed, here's why, here's what I tried" passes the gate. A polished "done" with no proof does not.

**The evidence gate.** When the agent stops after changing files or claiming done, `hooks/stop-gate.js` looks for the `ARNOLD REPORT` block. DONE needs pasted output on the Evidence line. DONE WITH GAPS also needs a Skipped line. FAILED needs a Failed line. Anything less sends the agent back.

**Limits, so Arnold doesn't push too hard.** 3 retries, then the agent stops and a human is told. Never edit a test just to turn it green. "I don't know" is a valid answer. No extra work to look busy.

**Modes.** Set line 1 of `AGENTS.md` (`<!-- agentpump-mode: pump -->`) or `AGENTPUMP_MODE`.

| Mode | What it does |
|------|--------------|
| `warmup` | Rules only. The hook warns, never blocks. |
| `pump` | Rules plus the stop hook. Default. |
| `olympia` | Pump, and each named excuse in the report is challenged once. |
| `off` | Off. Or delete the file. |

**Plain truth:** `AGENTS.md` alone is guidance, not a gate. Any agent that reads it follows the rules. The hard block needs the optional hook, and only hook-capable agents run it (Claude Code, Codex). The gate reads pasted output; it does not re-run your tests.

## The prompt

One prompt: [skills/arnold/SKILL.md](skills/arnold/SKILL.md). `AGENTS.md` is its compact copy. Everything else loads one of them.

## Install

Copy `AGENTS.md` into your project root. Done.

Want the hard gate in Claude Code or Codex? See [INSTALL.md](INSTALL.md).

## Commands

None. It's a rules file. `AGENTS.md` guides; the optional hook enforces.

## FAQ

**Can I turn it off?** Yes. He'll remember.

**My agent says the gate is too strict.** Stop whining. Show me the output.

**Will it loop all night?** No. 3 tries, then it stops and tells you.

**Does it make my agent slower?** It makes it run the tests it said it ran. That costs what the tests cost.

**Does it understand my test runner?** No. It looks for pasted commands and output. Any runner works.

## License

MIT. Not affiliated with or endorsed by Arnold Schwarzenegger.
