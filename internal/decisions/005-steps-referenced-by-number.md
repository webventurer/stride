# 005 — Commands refer to their steps by number

**Date:** 2026-12-21
**Status:** Accepted

## Context

Stride's commands point from one step to another all the time: `/linear:plan-work` alone does it about 70 times, with lines such as "continue to step 7" and "step 13 says when something is open". Combining two of its steps renumbered every step after them, which broke `epic-flow.md`, `card-start-review.md`, the drafter's instructions and 20 tests that look for exact step phrases.

That raised the idea of referring to steps by name instead, such as *Check the code* in place of "step 8", so that reordering steps would break nothing. Every reference in `plan-work.md` and the files around it was rewritten that way and then dropped before it was committed.

## Decision

Commands refer to their own steps by number. Headings keep their numbers, and a reference to another step gives its number.

A command is a sequence: an agent reads it top to bottom, on every run, in order. A number carries three facts at once: which step, what comes before it and what comes after it. "Continue to step 7" says the jump is forward and how far. A name carries none of that.

Names also blurred with the prose around them. `plan-work.md` says "the code check" in ordinary sentences throughout, and *Check the code* became a step name too, with only italics to tell them apart. A number can only ever mean one heading.

Names suit a collection, where each item is opened on its own and nothing comes before or after another, as with these decision records and the issues beside them. A command's steps are not a collection.

## Consequences

- **Renumbering costs edits.** Moving, adding or removing a step means updating every reference to the steps after it, in the command, in the files that cite it and in its tests, in the same change. A tidy-up that combines or splits steps weighs that cost against what it saves.
- **A stale number fails without warning,** pointing at the wrong step instead of at nothing. The tests that look for exact step phrases are the guard: after the combine they flagged every break at once.
- **If steps start being reordered often,** write each reference as a number with a name, such as "step 8 (*Check the code*)". Order stays readable, and a number that no longer matches its name shows up. Reordering has happened once, so this is not needed yet.
