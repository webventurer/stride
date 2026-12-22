# 006 — Reader-facing docs carry no build history

**Date:** 2026-12-22
**Status:** Accepted

## Context

The example on the page that says why a card's start check reads what changed opened "In codefu's epic WB-922, story WB-924 said the coordinator writes Test 2's hidden tests". A reader of stride can't look up WB-922, doesn't know codefu, and has never seen Test 2, so the example asks them to decode a job they weren't part of before it teaches anything. A search found the same habit in about a dozen more pages: real card numbers from stride's own board, another project's name, the date of a run, or a one-off detail of a real job.

The examples got there because each was written up from the run that taught the lesson. The real run was the evidence at the time, so it went in as the example.

Stride's Vision already says what the docs should do: "Anyone new to stride can follow every docs page: examples are generic, with no past card numbers or dates from how stride was built".

## Decision

Reader-facing docs carry no build history. That covers the commands, the skills, the docs site (except `docs/research/`), `README.md` and `onboarding/`. They hold no real card numbers, no run dates, no other projects' names and no one-off details of a real job. Each example is general and made up, with invented names where a name helps, and teaches the same point the real run taught.

A made-up identifier that only shows the shape of an argument stays, such as `/linear:start PG-205`. It is a format, not a record of a run.

Build history has homes of its own, where a reader who wants it goes looking: commit messages, the Linear cards, `internal/` and `docs/research/`.

## Consequences

- **A lesson from a real run is generalised before it lands in a doc.** The run stays the evidence, on the card or in the commit message, and the doc gets an example a newcomer can follow.
- **Generalising costs a little thought each time.** A made-up example has to make the same point as the real one, so writing it means stating the point first.
- **The pages that break this today** are fixed by one card that replaces each specific with a general example.
