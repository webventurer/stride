# stride

**All the speed. None of the mess.**

AI agents write code fast. But without structure, that speed turns into entropy — monolithic commits, untraceable history, and a codebase you're afraid to touch by day thirty.

stride gives you **atomic commits** — every change is one idea, independently revertible, with a reason attached. You get AI speed *and* a git history you can trust. That's the trade: you don't have to choose between fast and clean.

Everything installs as plain text into your `.claude/` directory — markdown skills and commands plus a small Python helper for Linear. No compiled binaries, no build step, no lock-in — read it, change it, make it yours.

## What you get

**`/vision`** — The guiding light. One canonical `VISION.md` at the repo root: what the project delivers, why it exists, what success looks like. Every issue, every feature, every architectural decision traces back to it. `/linear:plan-work` enforces this — issues drafted in a vacuum get flagged for trace-back, not just warned. Vision evolves rarely and reads as stakeholder language; the rest of stride's loop runs against it. *(Planning, ranking, and implementation all read `VISION.md` before deciding anything — that's the upstream-anchor role.)* See [the `/vision` skill](https://webventurer.github.io/stride/skills/vision) for the seven-question walkthrough.

**`/vision-evolve`** — Tends a Vision that already exists. When work fits no Success criterion, or two criteria overlap, the agent grows, rewords or folds the lines itself and copies the changed Vision to Linear, so `VISION.md` evolves with the work. A change found while planning is worded but not written: the card carries it, the card's branch adds it, and it reaches `VISION.md` and Linear when the card merges. It follows principles rather than steps: say something true and useful, grow the Vision instead of stretching a line, fold overlaps, name lasting outcomes rather than single cards. See [the `/vision-evolve` skill](https://webventurer.github.io/stride/skills/vision-evolve).

**`/linear`** — Commands covering the full development cycle. Plan work, create issues, implement on a branch, handle PR feedback, merge and close — all driven from Claude Code, all synced with [Linear](https://linear.app). Issues flow through your board automatically as you work.

![Kanban board](docs/public/kanban-board.svg)
*Issues flow from Backlog through In Progress to Done — driven entirely by `/linear` commands.*

**`/commit`** — Multi-pass atomic commits, called by `/linear` at every commit point. The agent stages selectively, checks coherence, verifies formatting, and writes commit messages that explain *why*, not just what. Every commit is one complete logical change, independently revertible.

![Commit pipeline](docs/public/commit-pipeline.svg)
*Multiple passes separate content decisions from formatting standards — catching the mistakes AI agents make.*

**`/craft`** — Structured prompt generation using the **C.R.A.F.T.** framework (Context, Role, Action, Format, Target). Built into `/linear:plan-work --craft` to sharpen issue descriptions *before* the agent drafts them. Without it, the agent works from whatever you typed — ambiguity in, ambiguity out. With it, you get a clear problem statement, well-scoped goals, and acceptance criteria that the agent can actually execute against.

**`/clear-speak`** — Plain-language rewriting for anything the agent writes. Point it at a doc, a command file, an issue draft, a commit message, or a README paragraph and it replaces jargon with words a non-engineer can follow first time. `/linear:plan-work` and `/linear:finish` link to it as stride's standard for what counts as jargon, so issue titles and Vision-trace explanations stay readable.

**`/parallel-sessions`** — Runs independent jobs, such as several Linear cards, as parallel Claude Code sessions, a set number at a time. Each session works in its own worktree and commits only its own work; the coordinator checks each branch against `main` before merging it, and brings you only the decisions that are yours to make. While they build, you can keep making quick changes to your app in your own session; [foreground loop, background structure](https://webventurer.github.io/stride/patterns/foreground-loop-background-structure) sets out the two lanes.

**`/fast-tests`** — Keeps a project's everyday test run under 30 seconds. It times every test, names why each slow one is slow, speeds it up or sets it aside, turns on running tests side by side, and fails the everyday run when it passes the limit: 30 seconds on your Mac and 60 on GitHub. One extra command still runs every test.

## The principle

**Speed up whenever you can, but never at the cost of quality. Scheduling is stride's job, not yours. Every finished card teaches the next ones.**

In practice that means four things:

- **Fast:** cards that don't depend on each other run side by side, and a card waiting on another holds back until that card is done.
- **Quality:** a card in a batch gets every check it would get on its own.
- **No scheduling for you:** you decide what goes in Todo. Stride decides the order and how many run at once.
- **Agile:** take a small step, see what it taught you, and change the plan before the next step.

## The loop

The skills aren't independent — each one feeds the next.

`/vision` sets the destination. `/craft` sharpens the problem. `/linear` turns it into a tracked issue (anchored to a Vision outcome) and manages the full lifecycle. `/commit` records each change as one atomic, revertible unit. Remove any piece and the loop still works, but the output gets worse.

There are two ways to run it. Build one card while you watch each step, which is the simplest way to start, or put cards in Todo and stride builds them side by side in the background while you make quick changes in your own session. [Foreground loop, background structure](https://webventurer.github.io/stride/patterns/foreground-loop-background-structure) sets out the two lanes, and [`/parallel-sessions`](https://webventurer.github.io/stride/skills/parallel-sessions) runs the cards.

## Install

```bash
npx github:webventurer/stride
```

This copies skills, commands, hooks, and docs into your project. It merges hook config into `.claude/settings.local.json` (gitignored, machine-local — your committed `settings.json` is never modified). Nothing is installed globally.

Before your first `/linear:*` command, install the prerequisites — `gh`, `uv`, `jq` — and add a Linear API key to `~/.env` — one key per workspace (`LINEAR_<WORKSPACE>_API_KEY`), selected per repo via `.stride.json`. On Windows that means working inside WSL (the hooks need a bash/zsh shell). See [Install](https://webventurer.github.io/stride/install) for the one-time setup.

## Quick start

```bash
# Verify stride can reach your Linear workspaces
/linear:check

# See what needs doing
/linear:next-steps

# Plan and create an issue
/linear:plan-work "add dark mode toggle"

# Implement it — branch, code, test, PR
/linear:start PG-123

# Commit your changes
/commit

# Address review feedback
/linear:fix PG-123

# Merge, clean up, done
/linear:finish PG-123
```

`/linear:start PG-123` builds that one card in your own session while you watch. Run `/linear:start` from `main` with no card and it builds two or more cards in Todo side by side in the background while you make quick changes in a second session; see [foreground loop, background structure](https://webventurer.github.io/stride/patterns/foreground-loop-background-structure).

## Migration skills

Two additional skills for migrating issues between workspaces live on the `migrate` branch. They're kept separate to keep the main install lightweight — you only need them when moving cards.

```bash
git checkout migrate
python -m venv .venv && source .venv/bin/activate
make install
```

| Skill | What it does |
|:------|:-------------|
| `/linear-to-linear` | Copy issues between Linear workspaces — descriptions, comments, labels, attachments, images, and state |
| `/trello-to-linear` | Migrate Trello cards to Linear issues — descriptions, comments, and checklists |

Both skills walk you through source/target selection interactively. Each phase has its own script with dry-run support. Switch back to main when you're done: `git checkout main`.

## Why this exists

Vibe coding is great on day one. By day ten you can't tell which change broke things. By day thirty you're afraid to touch anything. By day ninety you're rewriting from scratch.

stride trades a few minutes of setup for months of maintainability. Atomic commits make reverting safe. Linear integration makes priorities visible. Structured prompts make the agent's starting point explicit. The structure compounds — as AI models improve, it gets *more* from them, not less.

Read more about [agentic engineering](https://webventurer.github.io/stride/reference/agentic-engineering) — the philosophy behind the approach.

## Docs

Full documentation at the [docs site](https://webventurer.github.io/stride) or run locally:

```bash
pnpm dev
```

## Built by

![stride](docs/public/stride-hero.svg)

[@mikemindel](https://github.com/mikemindel)

## License

[MIT](LICENSE)
