# Before / after

Illustrative transcript, not a benchmark result.

## Before (no Arnold)

> I updated `parseDate` to handle empty input. Tests pass, should work now.

Nothing was run. One test was failing.

## After (pump mode)

> I updated `parseDate` to handle empty input. Tests pass, should work now.

Stop hook:

> Arnold: no proof, no done. No ARNOLD REPORT block. You changed files or claimed done. Run the check, paste the output, and end with the ARNOLD REPORT block. Can't prove it? Say so with Verdict: FAILED. Attempt 1 of 3.

The agent runs the suite, sees `# fail 1` in `parse.test.js` (a `null` input case), fixes it, reruns:

```
## ARNOLD REPORT
Asked:     handle empty input in parseDate
Done:      src/parse.js: return null for "" and null
Evidence:  $ npm test
           # tests 12  # pass 12  # fail 0
Skipped:   None
Failed:    First run failed parse.test.js "null input"; fixed the null branch.
Check:     callers that expected an exception on ""
Verdict:   DONE
```
