# Card check

> Checks a finished change against its card, promise by promise, before it merges. Run by [`/linear:start`](../start.md) step 11 before the pull request opens, and by [`/linear:finish`](../finish.md) step 8 before the merge. Its [late-round rule](#only-a-broken-main-promise-stops-a-late-round) also governs [`/linear:start`](../start.md) step 3. Both modes follow it; [unattended mode](unattended.md) changes nothing here.

The card is the agreement about what the work will do. The simplification, atomicity and Vision reviews each ask a different question, so a change can pass them all and still miss a promise. This check asks the one they don't: **does the change do what the card said?**

<mark>**Never edit the card to make a verdict pass.** A card changes only on purpose, with the user's sign-off, recorded on the card.</mark>

---

## Only a broken main promise stops a late round

Every rewording used to send the reviewers through the card again, and each round could find a smaller edge case and reword it once more. A late round ends because only a threat to the card's main promise stops it.

**A late round** is a check run again while the card's branch holds a commit not on `main` (`git log origin/main..<card-branch> --oneline` prints one), after an earlier round of the same check, start or end, gave its findings. There are three:

- The start check run again on a resumed job, after an earlier `**Card checked**` record
- The end check run again after a rewording (see [When the card is the problem](#when-the-card-is-the-problem))
- A fresh end check at [`/linear:finish`](../finish.md) step 8 that follows an earlier end check

A first start check and a first end check are never late, wherever they run. A card with no "The change:" line has no late rounds.

**The stop rule comes first.** Before the reviewers start, write one sentence saying what would break the card's main promise, as `Stop rule: <sentence>`, taken from the card's "The change:" line alone, with no sign-off. Save it to `/tmp/<identifier>/stop-rule.txt`. For a card promising that exported slides keep every picture, it reads "Stop rule: a picture is lost and the check doesn't list it". Copy that line unchanged into the round's record when the record is written: the pull request's `## Card check` section, or the `**Card checked**` comment for a start check, still posted only once the check completes. The sentence isn't changed once the findings are read. The reviewers aren't given it, and read the whole card as in any round.

**Only the stop rule stops.** Check each finding against the branch as usual, then sort it:

- **A finding the stop rule names** is acted on as in any round: the code is fixed, or the card reworded. In a start check, a `stop` it names stays a `stop`
- **An `unclear`, `uncheckable` or `contradictory` finding on a line the stop rule rests on** stops too. Such a line is a builder's-half line that promises the thing the stop rule says could break
- **Some findings stop whatever the rule says:** a check reaching outside the repo, a `done` finding from all three reviewers, and a `stale` stop for a decision recorded in a comment that the card doesn't carry, which is written into the card. An empty verdicts file, or a reviewer that leaves no findings file, also stops as in any round
- **Every other finding is a note.** Neither the card nor the code changes for a note

A lost picture is fixed. A duplicate picture is a note.

**Where notes go.** In an end check each note that holds gets a `Note` row in the [record's table](#3-record-the-result-in-the-pull-request), and one comment on the card lists them. It starts `**Late check notes**`, so [`issue check-scope`](../start.md#3-check-the-card) and the start reviewers read it as stride's own record. Post it with `uv run .claude/tools/linear_cli.py comment create <issue-id> --body @<file>`, following [Linear card language](card-language.md). In a start check each note is a line in the check record, which is the one comment listing them.

A `Note` is a finding that is real but outside the stop rule. `Not acted on` is still a finding that turned out not to hold. A note starts no round: it rewords nothing and changes no code, so there is nothing new to check.

---

## 1. Run the reviewers

Commit all work on the branch with `/commit` first, so the reviewers read exactly what will merge.

Spawn three fresh sub-agents at once with the Task tool (`general-purpose`, model `sonnet`, effort `high`), each with its own output path and its own lens from the brief's [Read through your lens](card-check-review.md#read-through-your-lens): the first "Promise by promise", the second "Try to break it", the third "Prove it". Give each **only** the card's title, its file and comments file, its lens and its output path — never your reasoning, the plan checklist or this conversation.

In a [late round](#only-a-broken-main-promise-stops-a-late-round), save the stop rule before anything else.

Save the card and its comments to files first, exactly as the card holds them now: the card may have been reworded since an earlier check, and `/linear:finish` runs this check in a session that never saved either. The reviewers can't reach Linear themselves, so the comments are saved for them, as an empty file when the card has none. The files sit outside the worktree, so they never dirty the tree the reviewers read, and their path holds the card's identifier, so cards running side by side never share them:

```bash
mkdir -p /tmp/<identifier> && uv run .claude/tools/linear_cli.py issue get <issue-id> | jq -r .description > /tmp/<identifier>/card.md
uv run .claude/tools/linear_cli.py comment save <issue-id> --to /tmp/<identifier>/comments.md
```

Then compute the [card fingerprint](#3-record-the-result-in-the-pull-request) with `git hash-object -w --stdin` and keep it for the record. `-w` stores the exact wording being checked in the repository, so a later [`/linear:finish`](../finish.md) can read it back.

Then give each reviewer:

> Read `.claude/commands/linear/reference/card-check-review.md` and follow it. Your lens is <Promise by promise | Try to break it | Prove it>. Review this branch's change since it left `main`. The card is: `<identifier> — <title>`. Read its exact description from `/tmp/<identifier>/card.md` and its comments from `/tmp/<identifier>/comments.md`. Write your verdicts as JSONL to `<output-path>`.

Sonnet at high effort is the setting [chain-of-command config](../../../skills/parallel-sessions/reference/chain-of-command-config.md#sonnet-at-high-effort-is-the-soldiers-sweet-spot) found as good as every higher setting while using fewer tokens than any of them. It was measured on implementation jobs, not on reviews.

Do not paste the diff. The reviewers run `git diff` themselves; their blindness to why the change looks the way it does is the point.

Read the verdicts from the three JSONL files, not the sub-agents' chat replies. Each promise takes the worst verdict any reviewer gave it, in this order: `unclear`, `broken`, `kept-unproven`, `kept`. A finding is any verdict other than `kept`.

## 2. Act on the verdicts

The check runs once. Check each finding against the branch, fix the ones that hold, and do not run the reviewers again. In a [late round](#only-a-broken-main-promise-stops-a-late-round), sort the findings by the stop rule first: the table below is for those that stop, and each other finding that holds is a **Note**.

| Verdict | What happens |
|:--------|:-------------|
| **Kept** | Nothing |
| **Kept, unproven** | When the proof the evidence names is missing, add it — a test, or the line that states the behaviour. When the branch already has it, record the finding as Not acted on, naming that proof |
| **Broken** | When the scenario in the evidence fails, fix the change so it works. When it doesn't fail, record the finding as Not acted on, with what you tried |
| **Unclear** | Stop and ask the user (see [When the card is the problem](#when-the-card-is-the-problem)) |
| **Empty file** | The card makes no checkable promise. Stop and ask the user (see [When the card is the problem](#when-the-card-is-the-problem)); never pass it silently |

An unclear verdict or an empty file from any reviewer stops for the user, whatever the other two found. In a late round, an unclear verdict stops only when the stop rule names it or rests on its line.

After the fixes, re-run the command's validation (build and tests) and commit them with `/commit`. In `/linear:finish`, also push them, so the pull request holds what will merge. The pull request records each fix next to its verdict, so the user's review is where a second look at a fix happens.

The check passes when every promise is kept, fixed, or recorded as Not acted on with its reason, or, in a late round, as a Note.

## When the card is the problem

An unclear verdict, an empty file, a promise the user would rather drop, or a broken verdict the user decides the code should not fix — each one means the card itself may be wrong. Stop in both modes and ask the user as "How to ask" below sets out, unless the fix leaves behaviour as it is today and keeps every ask, or settles an edge case of a decision the user has already made.

### When the fix leaves behaviour as it is today

A rewording that leaves behaviour as it is today and keeps every ask doesn't stop, in both modes. Today means `main` before this card: the new wording describes what `main` already does, so it can't hide a promise the branch broke, and every change the card asks for is still promised. Reword both halves in the same edit, so "The change:" never describes the old behaviour. Apply it with `uv run .claude/tools/linear_cli.py issue update <issue-id> --description @<file>`, then note it on the card with `uv run .claude/tools/linear_cli.py comment create <issue-id> --body @<file>`: which promise changed, from what to what, and that it leaves behaviour as it is on `main` and keeps every ask. Write the comment following [Linear card language](card-language.md). Then run the check from step 1 against the new wording, as a [late round](#only-a-broken-main-promise-stops-a-late-round).

### When the fix settles an edge case of the user's decision

A rewording that settles an edge case of a decision the user has already made, such as a promise quoting their decision, keeps their intent, so it doesn't stop either, in both modes. It is settled as [an edge case of a decision you've already made](asking-the-user.md#an-edge-case-of-a-decision-youve-already-made) sets out. Apply and note it as above, saying which decision it extends and how, then run the check from step 1 against the new wording, as a [late round](#only-a-broken-main-promise-stops-a-late-round).

A fix that changes what the card is for, its purpose or scope, still stops for the user.

### How to ask

Ask in the four labelled parts in order and nothing more, as [asking the user](asking-the-user.md) sets out.

Around the shape:

- **One finding per question.** The question holds only the finding that needs the user's decision. A finding the check fixes itself stays out of it.
- **The card's words, not the reviewers' labels.** Quote the card's own words where the question needs them.
- **Several promises stop the check together:** ask about them one at a time, each in the four parts, and ask the next only after the first is answered, and before the check runs again.
- **The card makes no promise the check can judge:** Context says so, The gap lists what the card does say, and My answer quotes one promise to add.
- **The user answers no:** ask for their own wording in one line, with no four parts for that line, and use it. Don't offer a second fix.
- **The user wants the code fixed, not the card:** they can say so at any time. The question doesn't list it as a second option.

### What the answer does

- **Yes** — apply only the wording the user gives or approves, rewording both halves in the same edit so "The change:" never describes the old behaviour, with `uv run .claude/tools/linear_cli.py issue update <issue-id> --description @<file>`. Then record the change on the card with `uv run .claude/tools/linear_cli.py comment create <issue-id> --body @<file>`: which promise changed, from what to what, why, and that the user signed off. Write the comment following [Linear card language](card-language.md). Then run the check from step 1 against the new wording, as a [late round](#only-a-broken-main-promise-stops-a-late-round)
- **Fix the code instead** — continue from step 2 with the user's direction

<mark>**No card changes silently, in unattended mode too: a change to what the card does waits for the user's yes, and only tidied wording or a settled edge case of the user's own decision gets a comment on the card instead.**</mark> Unattended mode fixes code without asking; it never decides what the card should promise.

## 3. Record the result in the pull request

The pull request body carries the latest verdicts, one row per promise, so a reader sees promise by promise what the change keeps, and `/linear:finish` can tell whether they still describe the branch:

```markdown
## Card check

Checked change: `<base>..<tree>`
Checked card: `<card fingerprint>`
Check cost: start <s> s (slowest of three), <n> stops, <n> notes · end <s> s (slowest of three), <n> findings: <n> fixed, <n> not acted on
Not covered: whether the change builds and passes alongside other cards' changes, which is left to the project's build, tests and CI
Stop rule: <sentence, in a late round only>

| Promise | Verdict | Evidence |
|:--------|:--------|:---------|
| <the card's words> | Kept | <test or line> |
| <the card's words> | Fixed | <what the reviewer found, and the fix> |
| <the card's words> | Not acted on | <what the reviewer found, and why it does not hold> |
| <the card's words> | Note | <what the reviewer found, and why the stop rule doesn't stop it> |
```

A promise with any finding that stops takes the row for what was done about it. A `Note` row is for a promise whose only findings that hold are notes.

The checked change names the card's own change by both its ends: `<base>`, the commit where the branch last left `main`, and `<tree>`, the exact content once the check's fixes are committed. Squashing or rewording commits keeps it. Note it straight after committing the check's fixes, never when the record is written: a change made in between must not inherit a pass it never had.

```bash
git fetch origin main
echo "$(git merge-base origin/main HEAD)..$(git rev-parse HEAD^{tree})"
```

The check cost line records what both checks took and what they found, so after a run of real cards the numbers show whether each check is worth its time. Take each time from the reviewer's completion notice; for the end check, the slowest of the three. A finding is counted once, even when several reviewers raised it. `/linear:finish` replaces the end part when it runs the check again.

The card fingerprint names the exact wording the change was checked against, so a promise added or reworded after the check is seen. It is computed from the card's title and description, by this command, which gets `-w` in step 1:

```bash
uv run .claude/tools/linear_cli.py issue get <issue-id> | jq -r '.title + "\n\n" + .description' | git hash-object --stdin
```

Moving the card between board columns keeps it; any change to the title or description gives a new one.

- **`/linear:start`** writes this section into the body when it creates the pull request (step 17)
- **`/linear:finish`** replaces the section after a re-check: save the body with `gh pr view <number> --json body -q .body`, replace the `## Card check` section, and write it back with `gh pr edit <number> --body-file <file>`. After a [behaviour-neutral change](#a-behaviour-neutral-change-needs-no-fresh-check) it adds that section's one line the same way

## Before merge: is the record current?

`/linear:finish` merges only a branch whose own change has a passing check against the card's current wording, or differs from what was checked only by a [behaviour-neutral change](#a-behaviour-neutral-change-needs-no-fresh-check). The card's own change is what differs between the branch and the point it last left `main`, so work that only `main` brought in calls for no new check.

Read the pull request body. Fetch `main` and give the script the record's `Checked change:` value, then compare the record's `Checked card:` value with the card fingerprint computed now:

```bash
git fetch origin main
.claude/tools/late_change.sh <checked-change>
```

- **`no fresh check: the card's own change is as checked`, same card, every verdict Kept, Fixed, Not acted on or Note** — the check is current. Push any commit GitHub doesn't have yet, so what merges is what step 4 of [`/linear:finish`](../finish.md) validated, and continue to the merge
- **Any other line from the script, or a different card, every verdict Kept, Fixed, Not acted on or Note** — judge what moved as the next section sets out
- **No `## Card check` section, or any other verdict** — the change never passed the check. Run the check once from step 1, then record the new result. With a section already there, that run is a [late round](#only-a-broken-main-promise-stops-a-late-round)

A record that holds `Checked tree:` instead of `Checked change:` names the whole branch's content. It is current on the same tree as `git rev-parse HEAD^{tree}`, the same card and every verdict Kept, Fixed, Not acted on or Note. With a different tree or card and passing verdicts, judge what changed as the next section sets out, giving the script the checked tree.

## A behaviour-neutral change needs no fresh check

A change made after a passing check that touches no promise on the card and changes no behaviour gives three reviewers nothing to judge, so it merges without them, as [favour speed of implementation over exhaustive testing](../../../stride/docs/principles/favour-speed-of-implementation-over-exhaustive-testing.md) sets out. Anything else gets a fresh check, and so does any doubt. Both parts must pass:

1. **The files.** List the files and folders the card's promises name or depend on, as paths from the repository root. From the branch, give them to the script after the record's checked change, or its checked tree:

   ```bash
   .claude/tools/late_change.sh <checked-change> <promised-path> ...
   ```

   Given a checked change, the script judges only the files where the card's own change differs from what was checked, never files that only `main` changed. `fresh check: <reason>` means run the check; a merge from `main` that clashed with the checked change, or a record it can't read or replay, prints this. `no fresh check: <files>` passes this part only when you are also sure that no promise depends on what those files now say, and that nothing behaves differently because of them.
2. **The card.** When the card fingerprint differs, read the checked wording with `git cat-file -p <checked-card>` and compare it with the card now. This part passes only when every line asks what it asked before. A promise added, dropped or changed in meaning, or wording git can't read back, means run the check.

When both pass, push the late commits and run [`/linear:finish`](../finish.md) step 4's validation on them; a failure stops the merge. Then add this line under the record's table, replacing any earlier one:

```markdown
Not checked again: <what changed> in <the files, or the card's wording> — it touches no promise on the card and changes no behaviour
```

Leave `Checked change:` (or `Checked tree:`) and `Checked card:` as they are, so a later run judges every change since the real check. Then continue to the merge.

When either part fails, run the check once from step 1, as a [late round](#only-a-broken-main-promise-stops-a-late-round), then record the new result.
