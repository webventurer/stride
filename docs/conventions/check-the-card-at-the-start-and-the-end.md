# Check the card at the start and the end

> The card is the agreement. Check it is a good one before the work starts, and check the work keeps it before it merges.

## In plain terms

Think of it like homework. The agent puts it this way:

- The card is the homework question. It says what the work has to do.
- The start check happens before any work. Three helpers read the question at once, each looking a different way, and make sure it's clear enough to answer. They do this when the question is written, and a vague bit is reworded then. They look again at the start only if something has changed since. By then the question stays as it is: a note beside it says how to read a vague bit, and a question that can't be answered goes back to be written again.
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

Take a made-up card that promises exported slides keep every picture. Say the only comparison of the finished work with its card runs after the merge. It finds two ways the export drops a picture and says nothing, after the simplification, atomicity and naming reviews have all passed it. With unattended mode on, there is no human approval step either, so nothing stands between the broken promise and `main`.

The end check can only be as good as the promises it reads. A promise like "the export is reliable" can never be shown kept or broken, so it passes whatever the code does. Cards in an epic are usually drafted together at planning time, before any of them has shipped, so a promise can also go stale while it waits: an earlier card changes the code, and the later card still promises something that no longer fits.

The tempting repair is the dangerous one. When code and card disagree, rewriting the card to match the code makes the check pass and the agreement worthless.

## The convention

### At the start

- **When it runs.** `/linear:plan-work` runs it on a draft before the card is filed, and on a revision before it is saved. `/linear:start` runs it again right after the Vision check, before a branch exists or any code is written — for each card as it is started, never for a whole epic at once, so a later card is checked against what the earlier ones actually shipped
- **How much it checks.** Each completed check leaves a record on the card: when `main` was read and which wording passed. At the start, a card whose record still matches its wording is checked only against what changed since: commits on `main` and comments on the card and its sibling cards. With nothing changed, no reviewer runs. A card with no record, or whose text has changed since, is checked in full
- **Who checks.** Three fresh reviewers at once, each through its own lens — Promise by promise, Try to break it and Prove it — reading the card with its comments, `VISION.md`, the current code and, for a card in an epic, what its finished sibling cards shipped and what changed since the card was written; never the conversation that planned it. Their findings are read as one list
- **What it reports.** Only problems, each naming the card's line and proposing how to settle it. A point a comment on the card already settles isn't raised again

| Finding | Meaning | A stop when |
|:--------|:--------|:-------------------|
| **Uncheckable** | A promise has no observable result — "works well", "is robust" | Always |
| **Contradictory** | Two promises cannot both hold, or the current code already makes one impossible | Always |
| **Missing** | The current code plainly has an edge case on the card's path that the card does not mention | How the edge case is handled decides whether a stated promise is kept |
| **Stale** | A promise or its Vision trace no longer fits what has changed since the card was written: a finished sibling card, a commit on `main` or a comment | A promise no longer fits. A Vision trace alone is a note, because `/linear:finish` checks the trace again |
| **Mechanism** | A promise is met by making an edit, whether or not the result it serves holds — "move the retry logic into its own file" | The edit is the card's only statement of that result. A card created before 6 October 2026, when card language began asking for behaviour, gets a note |
| **Done** | Everything the card promises already holds on `main` | Always. When all three reviewers agree, the card is cancelled |
| **Long** | The description runs past its template's length | Never |

Each finding is a **stop** or a **note**. A stop is a promise the builder would have to guess at, or that the end check couldn't judge; anything else is a note. A draft's stops are fixed in the draft. On a card already filed, the agent settles what it finds without touching the card's text:

- **No findings:** work starts without a prompt
- **Notes only:** they're posted in the check record on the card and work starts, in both modes
- **A stop that leaves every promise asking what it asked:** the agent adds a line to the check record saying how to read or prove the promise, and work starts, in both modes
- **A stop that means a promise can't be kept, or has to be added, dropped or changed:** the card [goes back to planning](#only-planning-changes-the-card), in both modes, before a branch exists

The start check feeds the end check. Every promise that survives it can be shown kept or broken, so the verdicts at the end mean something: a kept promise has proof, or nothing about it could fail unseen, and a broken one has a real scenario.

### At the end

- **When it runs.** `/linear:start` runs the check after validation and the simplification review, before it opens the pull request. `/linear:finish` runs it again before merging when the card's own change, its wording or the comments that clarify it have moved since the last passing check, so a fix pushed or a promise clarified after the check is checked too. The card's own change is what differs between the branch and the point it last left `main`: pulling in other cards' work without a clash leaves it as it was, while a clash with the card's change is checked again. Whether the card works alongside that other work is left to the project's build and tests
- **When a later change skips it.** A change that touches no promise on the card and changes no behaviour merges without a new check. Only `VISION.md`, `README.md` and pages under `docs/` that no promise rests on can count, card lines reworded to ask the same thing, and a comment that says nothing about how to read or prove a promise. Code, tests, config, agent instructions and any case in doubt are checked again. The pull request says what changed and why no new check ran
- **Who checks.** Three fresh reviewers at once, each seeing only the card, its comments and the change — never the author's reasoning, the plan or the conversation. A comment says how to read a promise, and counts as proof only of a promise that says its proof is posted on the card. Each promise takes the worst verdict any of them gives.
- **What it returns.** Every promise on the card — each expected outcome, edge case, constraint and test scenario — with one verdict
- **Where the result lives.** The pull request carries the verdict table, one row per promise, with a record of the card's own change and a fingerprint of the card wording, its clarifying comments included, that were checked

| Verdict | Meaning | What happens |
|:--------|:--------|:-------------|
| **Kept** | The change does it, and a named test, line or read-only check proves it, or the reviewer could name no failure that would go unseen without proof | Nothing |
| **Kept, unproven** | The change appears to do it, nothing proves it, and the reviewer names what would go wrong unseen. Proof the card asks to have posted on it needs no named failure until it's posted | The author adds the proof |
| **Broken** | A concrete scenario shows the change does not do it | The author fixes the code. When no fix can keep the promise, the card goes back to planning |
| **Unclear** | The card's wording cannot be checked, or contradicts itself | A comment settles how to read it, or the card goes back to planning |

The check runs once. The author checks each finding against the branch and fixes the ones that hold, without asking, in unattended mode too. The pull request records each fix, and each finding that did not hold with the reason, so the user's review is the second look. A card that makes no checkable promise goes back to planning rather than passing silently.

### Only planning changes the card

Once a card has been planned, only `/linear:plan-work` changes its title or description. Both checks, the builder, a lesson from another card and a batch's coordinator do one of two things instead, in interactive and unattended mode alike:

- **Comment,** when every promise still asks what it asked. That covers clearer wording, an edge case of a decision the user has already made, a lesson, and how a promise is proved. The builder and every later check read the comment with the promise. One added during or after the end check runs the check again, as a [late round](#late-rounds)
- **Send the card back to planning,** when a promise can't be kept, or has to be added, dropped or changed. The card moves to Backlog with its text unchanged and one comment in four labelled parts: Context, The gap, The question and My answer. Nothing merges for it, and other cards carry on. `/linear:plan-work WB-123` then revises the card, and shows you a revision that changes what the card does before saving it

A comment never drops or loosens a promise, so it can't hide a broken one.

### Late rounds

Once work on a card has started, checking it again can find a smaller edge case every time. So before a late round, the agent writes one sentence saying what would break the card's main promise, taken from the card's "The change:" line. This is the stop rule, and it isn't changed once the findings are read.

- **Which rounds are late.** The start check run again on a resumed job, the end check run again after a clarifying comment, and a fresh end check before merge that follows an earlier one. Each applies once the card's branch holds work. A first check is never late, and a card with no "The change:" line is judged as before
- **What stops.** A finding the stop rule names, and a promise it rests on that can't be judged. So do a check reaching outside the repo, a card all three reviewers find already done, a comment that asks for a promise to be added, dropped or changed, and a reviewer that returns nothing
- **Everything else is a note.** It is listed on the card and in the check's record, changes neither the card nor the code, and starts no new round. In the pull request's table it reads `Note`, which passes; `Not acted on` still means the finding did not hold

For a card promising that exported slides keep every picture, the stop rule is "a picture is lost and the check doesn't list it". A lost picture is fixed. A duplicate picture gets a note.

## Example

The card and every finding in this example are made up.

### Before

```text
# ❌ No one reads the card, at either end
"The export is reliable" rides along from planning, untested
simplification review: nothing to remove
commit atomicity: all atomic
Vision trace: verified
→ merged
```

### After

```text
# ✅ At the start: every promise must be checkable
"The export is reliable"
  → uncheckable: nothing in the finished work could show it false
    proposed: "exported slides keep every picture, and any picture
    that can't be exported is listed"
"The exported file opens in the slide viewer"
  → no finding: it can be shown kept or broken

# ✅ At the end: each promise gets a verdict before merge
"A failed export never leaves a half-written file"
  → kept: a test shows the file is written to a temporary file
    and swapped in
"Two people can export the same deck at once"
  → kept, unproven: correct, but no test exercises it, so a later change
    could make the second export wait for ever with nothing failing
"Exported slides keep every picture, and any picture that can't be
 exported is listed"
  → broken: a slide with a background picture exports blank,
    and the list doesn't name it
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
- As a substitute for writing a good card. The start check settles how to read weak wording; deciding what the card is for stays with the user

## Related conventions

- **[Specify the result, not the edit](specify-the-result-not-the-edit.md)** — a card written as results is a card whose promises can be checked
- **[Derive the plan when work starts](derive-the-plan-when-work-starts.md)** — the plan may change; the card's promises stay fixed, and this check holds the work to them
- **[Ask for the disproof](ask-for-the-disproof.md)** — a broken verdict must name the scenario that breaks the promise, not just doubt it

---

_The card is the agreement. Make it checkable before the work, check the work keeps it before the merge, and never bend the card to fit the work._
