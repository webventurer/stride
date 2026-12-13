# 001 — Card checks use about a third of a heavy user's Claude usage

**Date:** 2026-12-13
**Status:** Open

> **AI Assistant Note**: This is an open issue, not a decision. Treat the figures as one user's measurement on one project, and check them before acting on them. When the issue is settled, record the outcome in `internal/decisions/` and set this file's status to Closed, with a link to that decision.

A user rewriting a large app with stride used up a full 20x Max plan's usage in under two days, twice in a row. Their own analysis of 12 days of transcripts puts **card checks at 36% of all usage**, more than any other step. The checks catch real problems, so the question is how to make them cost less without making them miss more.

## 🚨 Quick reference

- **The problem:** every card check starts three fresh Sonnet reviewers, and a card can be checked up to four times. On the measured project that came to about 11 reviewers per card.
- **Where the cost sits:** the repeat rounds at the end check and at finish (21%), more than the check at filing (9%) and the start check (7%) together.
- **Proposed:** one reviewer, not three, when a check covers only what changed (saves about 8–11%), and a lighter check when an epic's cards are filed (about 4–6%).
- **The case against:** one reviewer was tried and missed problems the three lenses catch, which is why there are three.
- **Not yet measured:** what each reviewer loads before it reads the card. Each subagent starts with about 63,000 tokens, and about 80% of subagents are card-check reviewers.
- **Next step:** measure from the session transcripts before changing anything.

## A card can be checked four times, with three reviewers each time

Each card check runs three reviewers side by side, each through its own lens: "Promise by promise", "Try to break it" and "Prove it". A card can be checked four times:

1. When it is filed, by `/linear:plan-work`
2. When it starts, at `/linear:start` step 3
3. At the end, before the pull request opens (`/linear:start` step 11)
4. Again at `/linear:finish` step 8, when the card or the branch has changed since the end check

The start check already skips a card when nothing has changed since its last check. In an epic, though, `main` moves between cards, so the start check almost always runs again, with all three reviewers.

## Card checks were the largest single cost on the measured project

From 1 to 12 December 2026 the user measured every Claude Code transcript in one project: 164 sessions, about 1,800 subagents, 56,000 model calls and 131 cards through `/linear:start`. Tokens were weighted the way Claude Code's `/explain-usage` does it: reading saved context counts 0.1×, saving new context 2× and output 5×. That gave about 1,766 million weighted tokens, roughly 13.5 million per card.

| Step | Share of usage |
|:-----|:---------------|
| Card checks, all rounds | 36% |
| – end check and re-checks at finish (655 reviewers, about 1.7 rounds per card) | 21% |
| – check at filing in `/linear:plan-work` (498 reviewers) | 9% |
| – start check, step 3 (292 reviewers) | 7% |
| `/commit` skill's independent review (543 Opus reviewers, about 4 per card) | 8% |
| Plan | 8% |
| Independent `/code-review` (a rule of that project's own) | 7% |
| Fixing code review findings | 7% |
| Build, tidy first included | 6% |
| Pull request, gate and CI waits | 4% |
| Tests and end-to-end tests | 3% |
| `/linear:finish` | 3% |
| Simplification review | 2% |
| Card drafting, other commands and work outside stride | about 15% |

Two more findings cut across the table:

- **Long main sessions cost about 37%,** overlapping the steps above. Each call re-reads about 230,000 tokens of conversation (the median), from 85,000 before any work. Calls above 300,000 tokens were 17% of all usage, and there were 126 compactions. A card run second in a session cost 10.8 million weighted tokens, against 6.6 million for a card run first, though later cards may also have been bigger.
- **Starting subagents costs about 13%.** Each subagent loads about 63,000 tokens before it reads anything, and saving that context costs 2×. About 80% of all subagents are card-check reviewers.

The analysis also found two steps clearly worth their cost:

- **The independent code review:** of 1,001 findings, 540 were applied. 142 of 151 stories applied at least one, and 117 led to a bug-fix commit. Review plus fixes cost about 14% of usage, around 1.6 million tokens per story, which the analysis calls the best value per bug found in the whole process.
- **Tidy first:** 60 of 151 stories tidied something before the feature, and its cost is inside the build step's 6%.

## Two changes would cut about 12–17% of usage, and a third is worth a trial

1. **One reviewer, not three, when the check covers only what changed.** That means the start check after `main` has moved (a `check-scope` result of `changes`) and the repeat rounds at the end check and at finish. A card's first full check keeps three reviewers. Stride already lets only a broken main promise stop a late round, so a small change has less to find. Saves about 8–11% of usage.
2. **A lighter check when an epic's cards are filed.** Use one reviewer, or check all of an epic's cards together in one round. Each card still gets a full check before any code is written. Saves about 4–6%.
3. **Worth a trial:** run the `/commit` skill's review on Sonnet, or once per card rather than at every commit. Could save about 4–5%.

Together, each card would use about 12–17% fewer tokens and finish sooner, and every card would still get one full three-lens check before work starts.

## Three reviewers exist because one missed problems

- **One reviewer was tried and missed problems.** The three lenses exist because one reviewer didn't catch everything. Each lens looks for a different kind of fault, and the card's promises get sharper from all three.
- **The checks catch a lot.** Many card problems have been caught by them that would otherwise have reached the build.
- **Volume explains much of the gap.** 131 cards in 12 days is about 11 cards a day, run side by side. The maintainer, also running stride heavily, has not gone past 60% of a plan's usage, though that is an impression, not measured the same way. Running cards in parallel makes stride faster, and it also uses tokens faster.
- **The reviewers already run on Sonnet,** at half Opus's rate per token.

## Four questions decide which change is safe

- **Which lens finds what in a repeat round.** If one lens finds almost every stop in a late round, the other two can go from late rounds only. If the stops are spread across all three, one reviewer would miss them.
- **What makes up a reviewer's 63,000 starting tokens.** If most of it is context the reviewer doesn't need, such as installed skills, project instructions and hook text, trimming it saves cost without dropping a single lens. With about 1,400 reviewers that is roughly 90 million tokens loaded before any card is read.
- **Whether the weighting matches how plan usage is counted.** The 0.1×, 2× and 5× weights follow `/explain-usage`. If plan limits weigh tokens differently, the shares move.
- **How much is stride and how much is the project.** The independent `/code-review` and its fixes (14%) are that project's own rule, not stride's. A per-card cost from another stride project would show which costs are stride's alone.

## The transcripts can answer most of them without a trial

1. **Read each reviewer's findings from the session transcripts.** The records stride keeps don't say which lens raised a finding: a start check's record on the card and an end check's table in the pull request both merge findings that quote the same line into one. Each reviewer's own findings survive only in its sub-agent transcript, since the findings files sit in `/tmp`. Count, for each late round, which lens raised each stop, and whether that stop changed the card or the code. This answers the first question without a trial.
2. **Measure one reviewer's starting context.** Start one card-check reviewer and list what loads before it reads the card, with the size of each part.
3. **Compare per-card cost on a second project** with the same method, to separate stride's cost from the project's own rules.
4. **Then trial the change that the data supports,** on 10 cards, comparing what the repeat rounds find with what three reviewers found before.

## Source: the analysis as received


### The summary message

> From 1 to 12 December, across 131 cards on wordtracker-app, card checks used about 36% of all Claude usage. Each check starts three reviewers (prove it, try to break it, promise by promise), and a card can be checked up to four times: when it's filed, at start, at the end, and again at finish. That came to about 11 reviewers per card.
>
> Two changes:
>
> Use one reviewer, not three, when the check only covers what changed. This means the start check after main has moved (an issue check-scope result of changes) and the repeat rounds at the end or at finish. Keep three reviewers for a card's first full check. A small change doesn't need three independent readers, and Stride already lets only the main promise stop a repeat round. This saves about 8–11% of usage.
> Lighter checks when an epic's cards are filed. At filing, use one reviewer, or check all of an epic's cards together in one round. Each card is still checked in full before any code is written, so nothing goes unchecked. This saves about 4–6%.
>
> What it means: each card costs less and runs faster, and every card still gets one full three-lens check before work starts. The risk is that a one-reviewer repeat round misses an edge case that three reviewers would have caught. To test it, compare what the repeat rounds find over 10 cards.

### The method message

> Stride token usage on wordtracker-app, 1–12 Dec 2026
>
> I measured this from every Claude Code transcript in the repo: 164 sessions, about 1,800 subagents, 56,000 model calls and 131 cards through /linear:start. Tokens are weighted the way Claude Code's /explain-usage does it. Reading saved context counts 0.1×, saving new context 2×, and output 5×. That gives about 1,766M weighted tokens, roughly 13.5M per card.

### Screenshot 1: where it went, by step

| Step | Share |
|:-----|:------|
| **Card checks, all rounds (Stride)** | **36%** |
| – end check and re-checks at finish (655 reviewers, ≈1.7 rounds per card) | 21% |
| – check at filing in `/linear:plan-work` (498 reviewers) | 9% |
| – start check, step 3 (292 reviewers) | 7% |
| `/commit` skill's independent review (543 Opus reviewers, ≈4 per card) | 8% |
| Plan | 8% |
| Independent `/code-review` (our own rule) | 7% |
| Fixing code review findings | 7% |
| Build, tidy first included | 6% |
| PR, gate and CI waits | 4% |
| Tests and e2e | 3% |
| `/linear:finish` | 3% |
| Simplification review | 2% |
| Card drafting, other commands, non-Stride work | about 15% |

### Screenshot 2: the three biggest drivers

> **The three biggest drivers**
>
> 1. **Card checks: 36%.** Every round starts three fresh Sonnet reviewers. Altogether that was 1,445 reviewers for 131 cards, about 11 per card. The start check already skips a card when nothing has changed. In an epic, though, main moves between cards, so it almost always re-runs with all three reviewers.
> 2. **Long main sessions: 37%.** This is the cost of re-reading the conversation on every call, and it overlaps with the other groups.
>    - Each call re-reads about 230k tokens (the middle figure), from an 85k start before any work.
>    - Calls above 300k were 17% of all usage, and there were 126 compactions.
>    - A card run second in a session cost 10.8M, against 6.6M for one run first. Part of that gap is probably later cards being bigger.
> 3. **Starting subagents: about 13%.** Each subagent loads about 63k tokens before it reads anything, and saving that costs 2×. About 80% of all subagents are card-check reviewers.
>
> **Two suggested changes**
>
> 1. **One reviewer, not three, when the check only covers what changed.** That means the start check after main has moved, and the repeat rounds at the end check and at finish. Keep three reviewers for a card's first full check. Saves about 8–11% of usage.
> 2. **A lighter check at filing for an epic's cards.** Use one reviewer, or check an epic's cards together in one round. Each card still gets a full check before any code is written. Saves about 4–6%.

### Screenshot 3: suggested changes, trial and what isn't the problem

> **Two suggested changes**
>
> 1. **One reviewer, not three, when the check only covers what changed.** That means the start check after main has moved, and the repeat rounds at the end check and at finish. Keep three reviewers for a card's first full check. Saves about 8–11% of usage.
> 2. **A lighter check at filing for an epic's cards.** Use one reviewer, or check an epic's cards together in one round. Each card still gets a full check before any code is written. Saves about 4–6%.
>
> **Worth a trial:** running the `/commit` skill's review on Sonnet, or once per card instead of every commit. That could save about 4–5% of usage.
>
> **What it means:** each card would use about 12–17% fewer tokens and finish sooner, and every card still gets one full three-lens check before work starts. The risk is that a one-reviewer repeat round misses an edge case three reviewers would have caught. To check that, compare what the repeat rounds find over the next 10 cards.
>
> **What isn't the problem:** the independent `/code-review` with `--max-findings all` costs about 14% including fixes, and in December 54% of its 1,001 findings were applied. Tidy first is cheap: 60 of 151 stories tidied something before the feature.

### Screenshot 4: what's worth keeping

> - **The independent code review is clearly worth it.**
>   - Of 1,001 findings, 540 were applied (54%).
>   - 142 of 151 stories applied at least one, and 117 led to a bug-fix commit.
>   - 22 of the fixes came from findings past the tenth, which supports keeping `--max-findings all`.
>   - Review plus fixes cost about 14% of usage, around 1.6M tokens per story. Per bug found, that's the best value in the whole process.
> - **Tidy first is worth keeping.** 60 of 151 stories tidied something before the feature. Its cost can't be pulled apart from the build step, which is only 6% in total.
> - **The card checks are the ones worth questioning.** The first full check of a card earns its place; the repeat rounds with three reviewers are where the cost sits.
>
> The report has the corrected changes and this evidence: docs/research/2026-12-token-usage.md.
