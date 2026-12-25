# Carry lessons

> **What this is**: how [`/linear:finish`](../../finish.md) step 12 carries what a merged card taught to every card still to come, before the next card starts. It is the "learn, apply, then take the next step" part of the agile loop that [why the card start reads what changed](../reviews/why-card-start-reads-what-changed.md) describes.

<mark>**Every finished card teaches the cards still to come.**</mark> A card learns things the next cards need to know: a promise shape that keeps coming back unproven, a rule that clashed with the card, a library default that behaved differently, a shared piece one card owns, an order two cards must merge in. Once stride runs Todo by itself, nothing carries that lesson unless this step does.

## 1. Read what the merged card taught

Read the merged pull request's `## Card check` and `## Lessons for later cards` sections, and the card's check records:

```bash
gh pr view <number> --json body -q .body
uv run .claude/tools/linear_cli.py comment list <issue-id>
```

A check record is a comment starting `**Card checked**`, posted when the card was filed and when its start check completed, listing that check's stops and notes. A record with nothing below its first line, or only a late round's `Stop rule:` line, found nothing, and a card with no check record is read from the pull request alone. A pull request with neither section, such as one merged through `/linear:quick`, has nothing to read: report "no lesson for cards to come" and stop here.

Take the lessons from these records, never from memory of the build.

## 2. Name each lesson

State each start-check stop or note, and each row of the `## Card check` record whose verdict is Fixed, Not acted on or Note, as one rule about how a promise is worded or tested. For example, a finding that a promise naming two worktree locations was tested for one becomes "a promise naming two situations needs a test for each". Each line of `## Lessons for later cards` is a lesson as it stands.

Then judge each lesson with [moves the needle](../shared-rules/moves-the-needle.md). The judgement decides only which lessons step 5's report names as one-offs: every lesson is commented on each card it applies to. A lesson that has come back, which a comment on a card in Todo or the `## Card check` record of another recently merged pull request shows (read them when a lesson looks familiar), or that would cost a lot even once, moves the needle. A lesson that only repeats a **Lesson from** comment on the merged card is that same sighting, so neither that comment nor its copies on other cards show it came back.

## 3. Find the cards still to come

Ask stride which cards can hear a lesson, then read each one:

```bash
uv run .claude/tools/linear_cli.py cards-to-come <issue-id> --project "<project>" --batch <card> --batch <card>
uv run .claude/tools/linear_cli.py issue get <id>
```

Give one `--batch` for each card of the merged card's batch, as the coordinator's go names them, and none when the card ran outside a batch. The command lists the batch's cards in Doing or In Review, the cards in Todo, and the cards in Backlog or Backburner under the merged card's epic. No other card hears a lesson, and a listed card that no lesson applies to gets nothing.

## 4. Tell each card

A lesson reaches a card as a comment. This step never changes a card's title or description, never adds or removes a card, and moves only a card in Todo that a lesson breaks. A lesson breaks a card when it means a promise can't be kept, or has to be added, dropped or changed, or the card's purpose changes, as [comment or send back](comment-or-send-back.md) sets out.

Post one comment on each card a lesson applies to, headed **Lesson from <merged card>**, following [Linear card language](card-language.md). It names each lesson and how the card's promise should be read or proved because of it:

```bash
uv run .claude/tools/linear_cli.py comment create <id> --body @<file>
```

> **Lesson from WB-123**
>
> A promise naming two situations needs a test for each. This card promises it "works for a new repo and an existing one", so test each of the two.

When a lesson breaks the card, its column decides what else happens. Read the column again just before acting, because a card can start while this step runs:

| Column | What a lesson that breaks the card does |
|:-------|:----------------------------------------|
| Todo | [Send the card back](comment-or-send-back.md#sending-a-card-back). Its one send-back comment names the lesson and the merged card, in place of the **Lesson from** comment |
| Doing or In Review | Post the **Lesson from** comment and leave the card where it is. The session building it reads the comment before its work merges and applies the same rule |
| Backlog or Backburner | The card stays where it is. The **Lesson from** comment says what can't be kept and names the command that revises it, `/linear:plan-work WB-123` with the card's own number |

Post no question of your own about a lesson: a send-back carries it. A card that already holds a **Lesson question from** another card with no later comment starting `Answer:` still waits for its answer, as [`/linear:start`](../../start.md) step 1, a [Todo run](../batches/todo-run.md) and [`/parallel-sessions`](../../../../skills/parallel-sessions/SKILL.md#5-watch-and-check) set out.

## 5. Report what happened

End with one line for the summary: each card that got a lesson comment, grouped by column, with the cards sent back to planning and the one-off lessons named and left. Report "no lesson for cards to come" only when no card step 3 listed needed a comment, still naming any one-off lessons.
