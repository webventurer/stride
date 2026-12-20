---
name: fast-tests
description: Keep a project's everyday test run under 30 seconds. Times every test, names why each slow one is slow, speeds it up or sets it aside, turns on running tests side by side, and fails the everyday run when it passes its limit, with one extra command that still runs every test. Use when tests have grown slow or a project has no test time limit. Triggers on "fast-tests", "/fast-tests", "tests are slow", "speed up the tests", "test time limit".
---

# /fast-tests — keep the everyday test run under 30 seconds

A slow test run is felt on every change and every card, and nothing fails as it creeps up, so people notice only once it is painful. This skill finds the slow tests, deals with them, and sets a limit that fails the everyday run the day it is passed.

## The principle

**A project's everyday test run finishes within 30 seconds on your Mac and 60 on GitHub, and one full-suite command still runs every test.**

Speed comes from changing what the slow tests do, not from running fewer things unseen. Every test that is set aside is named in a file the person can read, and the full-suite command runs it.

## How it plays out

These steps are what the principle usually asks for, in this order. When a project fits none of them, go back to the principle.

### Time every test

Run the project's tests once with the runner's own report, then read it with [`fast_tests.py`](../../tools/fast_tests.py) `timing <report>`. It lists every test's time, slowest first, and draws a histogram of the times. The report flag for each runner is in the table below. A runner that is none of pytest, `node --test`, vitest or jest gets a message saying so; leave the project unchanged and tell the person.

| Runner | Report flag | Runs side by side | How the slow files are left out |
|:--|:--|:--|:--|
| pytest | `--junitxml={report}` | add `pytest-xdist`, and `-n auto` in the project's pytest options | copy [`templates/conftest.py`](templates/conftest.py) beside the tests |
| `node --test` | `--test-reporter=junit --test-reporter-destination={report}` | already does | `fast_tests.py files` lists the test files without them |
| vitest | `--reporter=json --outputFile={report}` | already does | `exclude` in the config, built from [`templates/speed-exclude.mjs`](templates/speed-exclude.mjs) |
| jest | `--json --outputFile={report}` | already does | `testPathIgnorePatterns` in the config, from the same module |

### Name the cause of each slow test

Read each slow test's code and name its cause. Four are common:

- **A real outside program.** The test starts a process, a shell command or a server. The sign is `subprocess`, `spawn`, `exec` or a port in the test.
- **A sleep.** The sign is `sleep` or a timer the test waits out.
- **The network.** The sign is a real URL or an HTTP client the test calls.
- **Start-up cost.** Set-up runs again for every test. The sign is a heavy fixture or `beforeEach` that builds the same thing each time.

### Treat each slow test in this order

1. **Fake the outside program.** Replace the process, the sleep or the network call with a stand-in, when the test is not about that program.
2. **Widen a fixture's scope** so set-up runs once for the whole file or run.
3. **Mark it slow.** Add its file to `slow_files` in the speed file. The everyday run skips it and the full-suite command runs it.
4. **Remove it, only when it is an exact duplicate of another test.** List each one for the person instead of deleting it unseen.

A test that is about the outside program itself, such as a launcher that must start real processes, goes straight to step 3: faking it would stop it testing anything.

For vitest and jest, add the slow files to the runner's own default excludes, never in place of them:

```js
// vitest.config.mjs
exclude: [...configDefaults.exclude, ...slowFiles(new URL("./test-speed.json", import.meta.url))]

// jest.config.mjs
testPathIgnorePatterns: ["/node_modules/", ...slowFiles(new URL("./test-speed.json", import.meta.url))]
```

### Turn on running tests side by side

Write it once into the project's own test setup, so the person, CI and stride all get it. For pytest that is `pytest-xdist` with `-n auto`. Before it goes on, copy [`fast_tests.py`](../../tools/fast_tests.py) into the tests folder, then use it to find the tests that share state, such as a fixed temporary folder, a port, an environment variable or a shared database:

```bash
python3 tests/fast_tests.py shared-state --serial "<runner command> --junitxml={report}" --parallel "<runner command> -n auto --junitxml={report}" --runs 3
```

It runs the tests alone once and side by side three times, and names each test that passes alone and fails side by side. Fix each one so it uses its own folder or port. When that is not possible, make the tests that share the thing run one after another: for pytest, give them the same `@pytest.mark.xdist_group("<name>")` and add `--dist loadgroup` to the pytest options, which keeps them on one worker in every run, the full-suite command included. Marking their file slow does not help, because the full-suite command runs side by side too.

### Keep the speed settings in one file

The speed file sits beside the tests and holds the limit and the slow files. The project's own test setup reads it, and the skill reads and writes it. For pytest it is `tests/test-speed.json`, read by `tests/conftest.py`:

```json
{
  "budget_seconds": { "mac": 30, "github": 60 },
  "slow_files": ["edition/test_share_sync.py"]
}
```

`budget_seconds` is the limit per machine: the `github` value applies when the `CI` environment variable is set, and the `mac` value otherwise. Write 30 and 60 unless the file already holds other values. `slow_files` lists the files marked slow, as paths from the project's root. For `node --test` it means files the everyday command leaves out by path; vitest and jest take them as an exclude list.

### Fail the everyday run when it passes its limit

Make the everyday test command go through the copy of `fast_tests.py` in the tests folder, so CI runs the limit without stride installed:

```bash
python3 tests/fast_tests.py run --speed-file tests/test-speed.json --command "<runner command> <report flag>"
```

When the run passes its limit it prints the 10 slowest tests, names `/fast-tests` as the way back, and fails. This holds on every machine, CI included.

### Add a full-suite command

Add `make test-all`, or the project's own equivalent, that sets `FAST_TESTS_ALL=1` and runs the runner as usual. Nothing is left out, slow files included. It has no limit.

## What this skill leaves alone

- It adds no check to `/linear:start` or `/linear:finish`. The limit failing the run is the signal.
- It never skips the limit on CI, and runs no slow tests in GitHub's check.
- It handles pytest, `node --test`, vitest and jest, and no other runner.
