# Rewrite an old card

> **What this is**: how [`/linear:plan-work WB-123`](../../plan-work.md#revise-a-card-already-on-the-board) moves a card that was filed before cards opened with a part for the reader into the new layout.
>
> **Why it exists**: an old card is hardest to read at exactly the moment it is about to be built, and rewriting every old card at once would spend effort on cards that may never be worked. [`/linear:start`](../../start.md) doesn't start a story or bug still in the old layout, so the person revises it first.

## 1. Write the new description

Write it into the [story](templates/story.md) or [bug](templates/bug.md) template, following [Linear card language](card-language.md).

- **Keep every promise.** Each expected outcome, constraint, edge case and test of the old card survives in the builder's half. Reword one only to fit the template's wording, never to change what it requires.
- **Today:** takes the facts about the current behaviour that the builder can't find in the code. A description of the code as it stands is dropped.
- **The problem:** takes the old card's case for filing, in one or two sentences. The rest of the backstory is dropped.
- **The change:** and **Example:** are written from the old card's own plan and expected outcome. They add no promise.
- **Serves:** quotes the Vision criterion the old card names, word for word. A card that names no Vision outcome gets no **Serves:** line, even when the project has a `VISION.md`, and the comment says so. For a card whose Vision link was put off when it was filed from another project, quote the criterion in this project's `VISION.md` that the card plainly serves. When no criterion fits without stretching, or the project has no `VISION.md`, leave out **Serves:** and say so in the comment.

## 2. Say what became of each part

The revision's one comment, headed `**Card revised**`, says the card was moved into the new layout and lists:

- each expected outcome, constraint, edge case and test of the old card beside the line it became
- what was dropped, and which comments were written in
- the reason for any missing **Serves:** line
- the old description in full, inside a collapsed section, so nothing is lost

Open the collapsed section with `+++ Old description` on its own line and close it with `+++` on its own line.
