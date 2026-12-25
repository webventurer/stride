# Asking the user

> The one shape for a question stride puts to the user.

A stop is only worth it if the user can decide in seconds.

## An edge case of a decision you've already made

An edge case of a decision the user has already made keeps their intent, so it is not a question for them. The coordinator settles it, records it in the run's decisions, and lists it in the final report. When the card's promise needs it spelt out, the coordinator posts a [clarifying comment](../cards/comment-or-send-back.md#a-clarifying-comment) saying which decision it extends and how. The card's title and description stay as they are.

A job that meets one asks its coordinator, not the user. A card run on its own, with no coordinator, settles it itself and names it in its summary.

For example, the user decided a change shows up "within a minute", and a sync finishes in the middle of copying. Letting the sync wait for the round to end keeps their minute, so it is settled, not asked.

## The four parts

A question has four labelled parts, in this order and nothing more:

1. **Context:** what this part of stride does, with an everyday comparison, and what recently changed.
2. **The gap:** what is still missing or wrong.
3. **The question:** one question, answerable yes or no, or by choosing one of two. When only the user can supply a value or their own wording, the question asks for that one thing instead.
4. **My answer:** the recommendation and why, kept short. When the answer is a change to a card, the new wording is quoted here, ready to approve, with the command that makes the change once the user says yes: `/linear:plan-work WB-123`. The step that asked never makes it.

When the question [sends a card back](../cards/comment-or-send-back.md#sending-a-card-back), the heading `**Sent back to planning**` is the first line of its comment. It is a heading, not a fifth part.

## Who it is written for

Write for a reader of about 16 who doesn't know the code. Leave out file names and class names. Explain any stride term in the same sentence it first appears in, as the example explains "slot" with "like tickets for a ride".

## An example question

On the card that adds restarts:

> **Context:** stride runs a few jobs at once, and each job needs one of a limited number of slots, like tickets for a ride. Until now, a job's session was started first and then sat there waiting for a slot, wasting effort. The card that made first runs wait fixed that: a job's session now starts only once its slot is free.
>
> **The gap:** that fix only covers a job's first run. When a job gets cut off, say by a lost connection, and is restarted, it's back to starting first and then waiting.
>
> **The question:** should the card that adds restarts also make restarted jobs wait for a free slot before they start, the same way first runs now do?
>
> **My answer:** yes. Otherwise the card that adds restarts brings the waiting back, just after the card that made first runs wait got rid of it. It's a small addition to the same card.

## What this does not cover

The approval and confirmation questions in `start.md`, `finish.md` and `quick.md`, such as "Does this look right?", and the questions `/linear:plan-work` asks while drafting a card.
