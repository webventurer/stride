# Check the card at the start and the end

> The card is the agreement. Check it is a good one before the work starts, and check the work keeps it before it merges.

## In plain terms

Think of it like homework. The agent puts it this way:

- The card is the homework question. It says what the work has to do.
- The start check happens before any work. Three helpers read the question at once, each looking a different way, and make sure it's clear enough to answer. If a bit is vague, the question gets reworded first. They do this when the question is written, and look again at the start only if something has changed since.
- The end check happens after the work is done. Three markers read the answer and say where it misses what the question asked.
- Then I go through what the markers said. If a marker is right, I fix the work. If I think a marker is wrong, I write "Not acted on" next to it, with my reason.

**The catch: at that last step the agent marks its own homework.** It decides which of the markers' comments to set aside.

- When you review the pull request yourself, you see every "Not acted on" note before the work goes in, and you can stop it.
- In unattended mode the work goes in as soon as the tests pass. Both checks still run, but nobody reads the notes the agent set aside until afterwards. Glance at the "Not acted on" rows once a card has merged, and see whether you agree.

Each pull request also records what both checks cost and found. After about ten cards, those numbers show whether each check earns its time, and whether the agent's "Not acted on" calls can be trusted.

## The check

Before work starts on a card, and again before the change merges, ask:

1. **Can every promise on the card be shown kept or broken?** A vague promise passes every check, because nothing can fail it
2. **Has someone who never saw the reasoning compared the change with the card?** The author reads their intent into the code; a stranger reads only what is there
3. **Does every promise on the card have a verdict?** "Looks done" is not a verdict on any one promise
4. **If the code and the card disagree, who decided which one changes?** Never the agent alone

<mark>Passing every other review does not mean the change does what the card said. Only a check against the card asks that question.</mark>

## Problem

A card is the agreement about what a piece of work will do: its expected outcome, its edge cases, its constraints, how to test it. The reviews that run before merge each ask something else. Is the code as simple as it can be? Is each commit one change? Does the work fit the Vision? None of them reads the card's promises against the finished change, so a change can pass all of them and still break a promise.

That is what happened in the premium-alerts story MM-961. The only comparison of the finished work with its card ran after the merge. It found two ways the code reports a signal's history as complete when the card says it must not, and the simplification, atomicity and naming reviews had all passed it. With unattended mode on, there is no human approval step either, so nothing stood between the broken promise and `main`.

The end check can only be as good as the promises it reads. A promise like "the history is reliable" can never be shown kept or broken, so it passes whatever the code does. Cards in an epic are usually drafted together at planning time, before any of them has shipped, so a promise can also go stale while it waits: an earlier card changes the code, and the later card still promises something that no longer fits.

The tempting repair is the dangerous one. When code and card disagree, rewriting the card to match the code makes the check pass and the agreement worthless.

## The convention

### At the start

- **When it runs.** `/linear:plan-work` runs it on a draft before the card is filed. `/linear:start` runs it again right after the Vision check, before a branch exists or any code is written — for each card as it is started, never for a whole epic at once, so a later card is checked against what the earlier ones actually shipped
- **How much it checks.** Each completed check leaves a record on the card: when `main` was read and which wording passed. At the start, a card whose record still matches its wording is checked only against what changed since: commits on `main` and comments on the card and its sibling cards. With nothing changed, no reviewer runs. A card with no record, or reworded since, is checked in full
- **Who checks.** Three fresh reviewers at once, each through its own lens — Promise by promise, Try to break it and Prove it — reading the card, `VISION.md`, the current code and, for a card in an epic, what its finished sibling cards shipped and what changed since the card was written; never the conversation that planned it. Their findings are read as one list
- **What it reports.** Only problems, each naming the card's line and proposing new wording

| Finding | Meaning | A stop when |
|:--------|:--------|:-------------------|
| **Uncheckable** | A promise has no observable result — "works well", "is robust" | Always |
| **Contradictory** | Two promises cannot both hold, or the current code already makes one impossible | Always |
| **Missing** | The current code plainly has an edge case on the card's path that the card does not mention | How the edge case is handled decides whether a stated promise is kept |
| **Stale** | A promise or its Vision trace no longer fits what has changed since the card was written: a finished sibling card, a commit on `main` or a comment | A promise no longer fits. A Vision trace alone is a note, because `/linear:finish` checks the trace again |
| **Mechanism** | A promise is met by making an edit, whether or not the result it serves holds — "move the retry logic into its own file" | The edit is the card's only statement of that result. A card created before 6 October 2026, when card language began asking for behaviour, gets a note |
| **Done** | Everything the card promises already holds on `main` | Always. When all three reviewers agree, the card is cancelled |
| **Long** | The description runs past its template's length | Never |

Each finding is a **stop** or a **note**. A stop is a promise the builder would have to guess at, or that the end check couldn't judge; anything else is a note. The check is the agent reviewing its own card, so the agent fixes what it finds and carries on.

- **No findings:** work starts without a prompt
- **Notes only:** they're posted in the check record on the card and work starts, in both modes
- **Any stop:** before a branch exists, the agent rewords the card so each promise can be built and judged, lists every change and the notes in the check record, and work starts, in both modes. It asks the user only when a fix would change what the card is for — its purpose or scope, not its wording

The start check feeds the end check. Every promise that survives it can be shown kept or broken, so the verdicts at the end mean something: a kept promise has proof, or nothing about it could fail unseen, and a broken one has a real scenario.

### At the end

- **When it runs.** `/linear:start` runs the check after validation and the simplification review, before it opens the pull request. `/linear:finish` runs it again before merging when the card's own change or its wording has moved since the last passing check, so a fix pushed or a promise changed after the check is checked too. The card's own change is what differs between the branch and the point it last left `main`: pulling in other cards' work without a clash leaves it as it was, while a clash with the card's change is checked again. Whether the card works alongside that other work is left to the project's build and tests
- **When a later change skips it.** A change that touches no promise on the card and changes no behaviour merges without a new check. Only `VISION.md`, `README.md` and pages under `docs/` that no promise rests on can count, and card lines reworded to ask the same thing. Code, tests, config, agent instructions and any case in doubt are checked again. The pull request says what changed and why no new check ran
- **Who checks.** Three fresh reviewers at once, each seeing only the card, its comments and the change — never the author's reasoning, the plan or the conversation. The comments count only as proof of a promise that says its proof is posted on the card. Each promise takes the worst verdict any of them gives.
- **What it returns.** Every promise on the card — each expected outcome, edge case, constraint and test scenario — with one verdict
- **Where the result lives.** The pull request carries the verdict table, one row per promise, with a record of the card's own change and a fingerprint of the card wording that were checked

| Verdict | Meaning | What happens |
|:--------|:--------|:-------------|
| **Kept** | The change does it, and a named test, line or read-only check proves it, or the reviewer could name no failure that would go unseen without proof | Nothing |
| **Kept, unproven** | The change appears to do it, nothing proves it, and the reviewer names what would go wrong unseen. Proof the card asks to have posted on it needs no named failure until it's posted | The author adds the proof |
| **Broken** | A concrete scenario shows the change does not do it | The author fixes the code |
| **Unclear** | The card's wording cannot be checked, or contradicts itself | Stop and ask the user |

The check runs once. The author checks each finding against the branch and fixes the ones that hold, without asking, in unattended mode too. The pull request records each fix, and each finding that did not hold with the reason, so the user's review is the second look. A card that makes no checkable promise stops the run rather than passing silently.

### Never quietly rewrite the card

- The agent never edits a card to make a verdict go away. At the start, before any code exists, it rewords weak promises in the open, recorded in a comment on the card; a reworded promise then cannot hide a broken one, because nothing has been built against it yet
- When the card looks wrong at the end, the run stops and asks the user in four labelled parts: Context, The gap, The question and My answer. The user decides whether to fix the code or change the card, in interactive and unattended mode alike
- Two kinds of change go ahead without stopping, with a comment on the card. Tidied wording describes what `main` already does before this card and drops nothing the card asks for. A settled edge case keeps the intent of a decision the user has already made, and the run also lists it in its final report
- A changed card gets a comment on the card saying what changed, why, and either that the user said yes, that it only tidies the wording, or which of the user's decisions it settles an edge case of. The check then runs again against the new wording, as a [late round](#late-rounds)

### Late rounds

Once work on a card has started, checking it again can find a smaller edge case every time. So before a late round, the agent writes one sentence saying what would break the card's main promise, taken from the card's "The change:" line. This is the stop rule, and it isn't changed once the findings are read.

- **Which rounds are late.** The start check run again on a resumed job, the end check run again after a rewording, and a fresh end check before merge that follows an earlier one. Each applies once the card's branch holds work. A first check is never late, and a card with no "The change:" line is judged as before
- **What stops.** A finding the stop rule names, and a promise it rests on that can't be judged. So do a check reaching outside the repo, a card all three reviewers find already done, a decision in a comment that the card doesn't carry, and a reviewer that returns nothing
- **Everything else is a note.** It is listed on the card and in the check's record, changes neither the card nor the code, and starts no new round. In the pull request's table it reads `Note`, which passes; `Not acted on` still means the finding did not hold

For a card promising that exported slides keep every picture, the stop rule is "a picture is lost and the check doesn't list it". A lost picture is fixed. A duplicate picture gets a note.

## Example

The end verdicts come from the post-merge review of MM-961; the start finding is illustrative.

### Before

```text
# ❌ No one reads the card, at either end
"The history is reliable" rides along from planning, untested
simplification review: nothing to remove
commit atomicity: all atomic
Vision trace: verified
→ merged
```

### After

```text
# ✅ At the start: every promise must be checkable
"The history is reliable"
  → uncheckable: nothing in the finished work could show it false
    proposed: "complete is true only when every row since the
    plan-added row is held"
"covered_until is the newest report time on the latest page in an
 unbroken run, never the time a page was fetched"
  → no finding: it can be shown kept or broken

# ✅ At the end: each promise gets a verdict before merge
"The API reads while cron writes; a reader never sees a half-written file"
  → kept: a test shows the history is written to a temporary file
    and swapped in
"Concurrent reads"
  → kept, unproven: correct, but no test exercises it, so a later change
    could make a second reader wait for ever with nothing failing
"A per-signal page without [the plan-added row] proves nothing, however short"
  → broken: a 1-row signal page with no plan-added row, fetched after a gap,
    turns the signal complete: true
→ merge refused until the broken promise is fixed and the proof added
```

## Why this is useful

- What merges is what was agreed, not what the author believes was agreed
- A vague or stale promise is fixed before code is written against it, while it is still cheap to change
- A broken promise surfaces as a concrete scenario while it is still cheap to fix, not as a follow-up after merge
- Unattended runs keep a real check in place of the human approval they skip
- The card stays trustworthy, because it never bends to match the code without the user saying so
- A reader of the pull request sees, promise by promise, what the change keeps

## When to avoid

- `/linear:quick` work, which has no card until after it merges
- Discovery spikes whose purpose is to learn what the result should be — there is nothing to keep yet
- As a substitute for writing a good card. The start check fixes weak wording; deciding what the card is for stays with the user

## Related conventions

- **[Specify the result, not the edit](specify-the-result-not-the-edit.md)** — a card written as results is a card whose promises can be checked
- **[Derive the plan when work starts](derive-the-plan-when-work-starts.md)** — the plan may change; the card's promises stay fixed, and this check holds the work to them
- **[Ask for the disproof](ask-for-the-disproof.md)** — a broken verdict must name the scenario that breaks the promise, not just doubt it

---

_The card is the agreement. Make it checkable before the work, check the work keeps it before the merge, and never bend the card to fit the work._
