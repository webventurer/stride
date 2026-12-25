# Comment or send back

> **What this is**: what stride does with anything it learns about a card once the card has been planned. The start check, the builder, the end check, a carried lesson and a batch's coordinator all follow it.
>
> **Why it exists**: the card is what the user agreed to. When a later step changes its words, what gets built and checked can drift from that agreement without the user seeing it happen.

<mark>**Only [`/linear:plan-work`](../../plan-work.md) writes a card's title or description.**</mark> Every other step leaves the text alone and does one of two things:

- **Comment** when every promise still asks what it asked and the card is still for the same thing. That covers clearer wording, an edge case of a decision the user has already made, a lesson, and how a promise is proved.
- **Send the card back** when a promise can't be kept, or has to be added, dropped or changed, or when the card's purpose changes.

For example (illustrative), a card promises that a video export keeps every slide. "Prove it on made-up files instead of your video" is a comment, because the promise stays. "Drop the video export" sends the card back.

## A clarifying comment

Open the comment with `**Clarifies this card**` on a line of its own. Then quote each promise in the card's words and say how to read it or prove it, following [Linear card language](card-language.md):

> **Clarifies this card**
>
> "Every picture is kept": a slide's background picture counts as a picture.

Post it with `uv run .claude/tools/linear_cli.py comment create <issue-id> --body @<file>`. The start check doesn't post a separate one: it puts the same heading and lines last in its check record.

**It counts.** The builder and the start-check, end-check and simplification reviewers read each promise together with its clarifying comments. A later check doesn't raise the same point again or ask for it to be written into the card.

**A comment never drops or loosens a promise.** One that would is a reason to send the card back, whoever wrote it.

### Which comments clarify a card

Every comment does, a **Lesson from** another card, an `Answer:` and one the user typed included, apart from these:

- **Stride's own records,** told apart by how they open: `**Card checked**`, `**Late check notes**`, `**Vision trace**`, `**Sent back to planning**` and `**Lesson question from`. They clarify nothing, apart from the part of a record under `**Clarifies this card**`
- **Anything up to the latest `**Card revised**` comment,** because that revision wrote what still applied into the text

`uv run .claude/tools/linear_cli.py issue wording <issue-id>` prints the card with the comments that count.

A clarifying comment posted during or after the end check is checked against the change before the merge, as the [card end check](../reviews/card-end-check.md#before-merge-is-the-record-current) sets out.

## Sending a card back

Do this in both modes:

1. **Write one comment** headed `**Sent back to planning**`, saying what can't be kept. Under the heading it carries the four labelled parts in order, as [asking the user](../shared-rules/asking-the-user.md) sets out. When several promises can't be kept, The gap names each one. End My answer with the command that revises the card, `/linear:plan-work WB-123` with the card's own number. New wording offered there is carried out by that command once the user says yes, never by the step that asked.
2. **Post the comment, then move the card to Backlog,** leaving its title and description as they are:

   ```bash
   uv run .claude/tools/linear_cli.py comment create <issue-id> --body @<file>
   uv run .claude/tools/linear_cli.py issue update <issue-id> --state Backlog
   ```

3. **Stop work on the card.** Nothing merges for that card. Commit any work in progress to its branch with `/commit`, so the next start finds it. The branch and any open pull request stay, and the next `/linear:start` carries on from them after the revision. Show the user the comment and the command. As a `/parallel-sessions` job, tell the coordinator the card was sent back, as the job's brief sets out. Other cards carry on, and a run's final report lists this one.

When the user would rather keep the promise and have the work done another way, they say so in a comment starting `Answer:` and put the card back in Todo.
