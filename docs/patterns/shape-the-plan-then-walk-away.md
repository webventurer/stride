# Shape the plan, then walk away

> **AI Assistant Note**: When the user is planning a piece of work made of several cards, reference this pattern. Help them shape the epic and its cards in conversation first, explain the plan back to them when they ask, run `/craap` on the plan when they ask, and fix every contradiction between cards before anything is built. Only then does `/linear:start` run.

Spend the time on the plan, not on fixing what got built. Shape the epic and its cards with Claude until you like them, have Claude explain the plan back to you, and run `/craap` on it a couple of times. Then start the run with `/linear:start` and leave it to build. A mistake costs one sentence to fix on a card and a whole rebuild to fix in code, so the time you spend shaping the plan is the cheapest time in the project.

**Goal:** Come back to something you actually like.

---

## Quick reference

| Aspect | Description |
|:-------|:------------|
| **One-liner** | Shape the cards in conversation until you're happy, hear the plan explained back, critique it, then run it unattended |
| **Use when** | A piece of work needs several cards, or an epic, and you want to leave the run to build without checking in |
| **Key benefit** | The run builds what you meant, because every decision was made while it was still a sentence on a card |
| **Time it takes** | About 45 minutes of shaping for a run of ten or so cards |
| **The test** | Could you explain what each card does, in what order, and what you'll have at the end? If not, the plan isn't ready |

---

## The problem

A run builds exactly what its cards say. When the cards are only roughly right, the run fails in ways no reviewer catches:

- **It builds the wrong thing well.** Every check passes, because each card was kept to the letter, and the result still isn't what you wanted.
- **Cards disagree with each other.** One card says a page has two buttons, and a later card adds a third without saying so. Each is fine on its own, and they clash when the second is built.
- **Decisions arrive mid-run.** A question you could have answered in a minute while planning stops a card halfway through, and the cards behind it wait.
- **You check in all the time.** Not trusting the plan, you watch the run instead of leaving it to build.

---

## The solution

Five steps, in order. The first three are conversation, and the work they do is deciding.

### 1. Shape the cards in conversation

Talk the work through with Claude until you know what you want, then file the cards with [`/linear:plan-work`](/skills/linear). Keep going back and forth: each answer you give changes what the cards say, and every change goes onto the card the same turn, with `/linear:plan-work` and the card's number, so the cards stay the one record of what was decided. Once the run starts, nothing else changes a card's text.

### 2. Hear the plan explained back

Ask Claude to explain the plan to you as if you hadn't written it:

> Talk me through the plan in detail: what each card does, in what order, and what I'll have at the end. I want to check we're building what I actually want.

Hearing your own plan in someone else's words shows the gap between what you said and what you meant. That is where the best changes come from: in practice, the explain-back is when you notice the feature you forgot, or a behaviour you'd assumed but never wrote down.

### 3. Run `/craap` on the plan, more than once

`/craap` is a review skill that reads the plan through five lenses: critique, risk, the flow between cards, alignment with the goal and an outsider's view. Run it, apply what you agree with, then run it again on the changed cards. Each pass finds less, and the second usually finds the gaps the first pass's changes made.

For the last pass, ask for the goal first:

> Do one final /craap analysis on the cards. First state what we're trying to achieve, then tell me whether these cards achieve it.

Stating the goal first gives the review something to judge against, so it can say which cards serve it, which only save you effort, and what's missing.

### 4. Read the cards as one set

Read every card together, not one at a time, and fix what only shows across them:

- **Rules that later cards break.** A card that says "the page has only these two buttons" breaks when a later card adds one. Each later card names what it adds.
- **Lists that later cards depend on.** When one card refuses everything not on its list, every later card that needs something new adds it to that list.
- **Promises about cards not yet built.** A card that waits for another names it under its assumptions, and its blocked-by link says the same.
- **Changes that move shared files.** A rename or a move runs on its own, before the cards that edit the same files, and those cards already use the new names.
- **A new Vision line.** It travels with the first card that needs it, and the cards that run beside that card wait for it, so none reaches its merge serving a line that isn't there yet.

### 5. Order Todo, start the run, walk away

Put the cards in Todo in the order that gets something usable soonest: the cards on the longest chain of waits first, and the conveniences after. Then run `/linear:start` with [unattended mode](/reference/stride-json) on, and leave it. The cards build side by side as their blockers merge, and the run's report waits for you.

---

## What this pattern is not

- **Not planning everything up front.** Shape the cards for this run, not the whole product. The run teaches things, and [`/linear:finish`](/skills/linear) carries each lesson to the cards still to come.
- **Not a reason to delay starting.** When the explain-back matches what you want and a `/craap` pass finds nothing worth changing, the plan is ready. Start.
- **Not a substitute for the card checks.** Each card is still checked before it's built and again before it merges. Shaping the plan makes those checks find less, because the questions they would have raised were settled while planning.
