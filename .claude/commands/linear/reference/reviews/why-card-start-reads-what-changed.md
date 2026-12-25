# Why the card start reads what changed

> **What this is**: why a card's start check reads what has changed since the card was written, before any work on the card begins. [`/linear:start`](../../start.md) step 3 runs that check, and [card start check reviewer instructions](card-start-check-reviewer-instructions.md) is the reviewer's brief.

<mark>**A plan is a map, not a contract.** When the ground changes, update the map before you walk on.</mark>

A card is written before the work around it happens. Cards in an epic are often drafted together, before any of them has shipped, and then they wait. While a card waits, the ground moves: a sibling card ships, a pattern doc lands on `main`, a comment on an open card settles a question the card guessed at. A builder who follows the card as written follows the old plan, and the end check then judges the change against promises nobody wants any more.

So every card start begins with the agile loop:

1. **Find out where you are.** Read what changed since the card's description last changed: commits that reached `main`, and comments on the epic's open sibling cards.
2. **Adjust your understanding.** Any promise the change has overtaken is a `stale` finding, naming the change. It is settled by a comment when every promise still asks what it asked, and otherwise the card [goes back to planning](../cards/comment-or-send-back.md).
3. **Take the small step.** Build the card as it now reads, with its comments.
4. **Repeat.** The next card starts the same way, with this one's work as part of the ground it reads.

## An example

Say a story in an epic has the coordinator write a set of hidden tests. While the story waits and a sibling card is still open, a pattern doc lands on `main` that has a fresh writer session write them instead, so the coordinator never reads them. A start check that reads only finished siblings can't see that doc. One that reads what reached `main` since the card's description last changed finds it, and the card goes back to planning before anyone builds the old plan.
