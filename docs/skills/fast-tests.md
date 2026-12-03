# /fast-tests — Keep the everyday test run under 30 seconds

A slow test run is felt on every change and every card, and nothing fails as it creeps up, so people notice only once it is painful. `/fast-tests` finds the slow tests, deals with them, and sets a limit that fails the everyday run the day it is passed.

**The principle:** a project's everyday test run finishes within 30 seconds on your Mac and 60 on GitHub, and one full-suite command still runs every test.

## What it does

1. **Times every test** with the runner's own report, and draws a histogram of the times.
2. **Names the cause of each slow test** by reading its code: a real outside program, a sleep, the network, or start-up cost.
3. **Treats each slow test in this order:** fake the outside program; widen a fixture's scope so set-up runs once; mark it slow; remove it. Removal is only for an exact duplicate of another test, and the agent lists each one for you instead of deleting it unseen.
4. **Turns on running tests side by side** where the runner needs it. For pytest that is `pytest-xdist` with `-n auto`. First it runs the tests side by side three times to find any that share state, such as a fixed temporary folder or a port, and fixes them.
5. **Keeps the speed settings in one JSON file** beside the tests. It holds the limit per machine and the list of slow files.
6. **Fails the everyday run when it passes its limit.** The failure prints the 10 slowest tests and names `/fast-tests` as the way back. The check lives in your project's own files, so CI runs it without stride installed.
7. **Adds a full-suite command** that runs every test, slow ones included.

## The speed file

```json
{
  "budget_seconds": { "mac": 30, "github": 60 },
  "slow_files": ["edition/test_share_sync.py"]
}
```

The `github` limit applies when the `CI` environment variable is set, and the `mac` limit otherwise. Files in `slow_files` are skipped by the everyday run and run by the full-suite command.

## Runners

pytest, `node --test`, vitest and jest. Any other runner is reported to you and the project is left unchanged.

## Stride's own tests

Stride runs the skill on itself. `pnpm test` is the everyday run with the limit over the Node and Python tests together, and `pnpm test:all` runs every test. The speed file is `test/test-speed.json`.

## When NOT to use

- The tests already finish well inside the limit. There is nothing to speed up.
- The runner is not one of the four. The agent says so and changes nothing.
