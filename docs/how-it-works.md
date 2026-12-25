# How it works

stride installs as plain markdown files in your project's `.claude/` directory. No runtime dependencies, no build step — Claude Code reads the files and follows the instructions.

## What gets installed

```
your-project/
├── VISION.md                # Project anchor — what it delivers, why,
│                            # Success criteria. Every issue traces back
└── .claude/
    ├── skills/
    │   ├── vision/          # /vision skill
    │   │   └── SKILL.md     # Seven-question walkthrough → VISION.md
    │   ├── vision-evolve/   # /vision-evolve skill
    │   │   └── SKILL.md     # Principles for tending an existing Vision
    │   ├── commit/          # /commit skill
    │   │   ├── SKILL.md     # Principles, coherence test, atomicity rules
    │   │   └── WORKFLOW.md  # Multi-pass execution sequence
    │   ├── craft/           # /craft skill
    │   │   └── SKILL.md     # CRAFT prompt framework
    │   ├── clear-speak/     # /clear-speak skill
    │   │   ├── SKILL.md     # The plain-language test and rewrites
    │   │   └── WORKFLOW.md  # Spot the jargon, swap it, check it
    │   ├── parallel-sessions/ # /parallel-sessions skill
    │   │   ├── SKILL.md     # The coordinator's process
    │   │   ├── BRIEF.md     # The brief each job session follows
    │   │   └── scripts/     # The slot store and run measurements
    │   └── fast-tests/      # /fast-tests skill
    │       ├── SKILL.md     # Find slow tests, set the limit
    │       └── templates/   # Files a project copies in
    ├── commands/
    │   └── linear/          # /linear:* commands
    │       ├── start.md     # Implement an issue
    │       ├── finish.md    # Merge + mark Done
    │       ├── fix.md       # Address PR feedback
    │       ├── plan-work.md # Create + refine issues
    │       ├── next-steps.md# Show priorities
    │       └── ...          # Five more, plus reference docs
    ├── stride/docs/         # Foundational knowledge
    │   ├── concepts/        # Core ideas (atomicity, SRP)
    │   ├── patterns/        # Reusable approaches (git patterns)
    │   └── principles/      # Guiding rules
    └── hooks/               # Safety enforcement
        └── do_commit.sh     # Commit wrapper
```

`VISION.md` lives at the repo root, not under `.claude/` — it's a stakeholder-readable artefact, not a Claude Code internal. The `/vision` skill writes it; the `/linear:*` commands read it as the anchor for every issue, ranking, and implementation decision.

## The three layers

### 1. Knowledge (`.claude/stride/docs/`)

Foundational concepts the agent needs to understand *why* things work a certain way. The commit skill references `atomic-git-commits.md` as required reading — without it, the agent would follow rules without understanding the reasoning behind them.

### 2. Skills and commands (`.claude/skills/`, `.claude/commands/`)

Executable instructions the agent follows step by step. Every skill has a `SKILL.md` with its principles, decision rules and reference material. `/commit` and `/clear-speak` also have a `WORKFLOW.md` with the exact execution sequence.

**Skills** live in `.claude/skills/` and are invoked directly (`/commit`, `/craft`, `/clear-speak`). A skill is a self-contained methodology the agent internalises.

**Commands** live in `.claude/commands/` and are namespaced (`/linear:start`, `/linear:finish`). Each command is a single markdown file describing one discrete action. Commands are grouped by integration — all ten Linear commands share context but execute independently.

The distinction: a skill teaches the agent *how to think* about a problem (atomic commits, prompt crafting). A command tells the agent *what to do* in a specific situation (start an issue, merge a PR).

### 3. Safety (`.claude/hooks/`)

Hooks that enforce discipline at the tool level:

- Block bare `git commit` into your project or its worktrees — forces use of the `/commit` skill. A commit in a repository outside the project, such as a scratch repository a test builds, passes, and so does a command that only mentions the words, such as a search
- Reject a commit message whose subject runs past 50 characters or whose body lines run past 72
- Send the design principles to the agent with every prompt

**Important:** the hooks are shell scripts. If they fail silently (permissions, wrong shell, Windows without WSL), the safety net disappears — the agent will use bare `git commit` without the multi-pass methodology. See the [install guide's known limitations](/install#hook-scripts-require-bash) for how to verify they're working.

## The `/commit` multi-pass methodology

When you run `/commit`, the agent doesn't just stage and commit. It runs a series of distinct passes, each with a different cognitive focus:

| Pass | Focus | What it catches |
|:-----|:------|:----------------|
| **Pre-flight** | Change inventory, tests | Files grouped by session instead of by purpose |
| **Content** | Selective staging, coherence | Hitchhiker files that don't belong to this change |
| **Standards** | Message format, checklists | Missing prefix, "and" in the subject, wrong mood |
| **Final review** | Sanity check | Last chance to catch anything before it lands |
| **Post-commit** | The commit as it landed | Files that serve a different purpose from the message |
| **Independent review** | A fresh reviewer who never saw the grouping | A second purpose the author talked themselves past |

The separation matters because of **content focus blindness** — both people and AI consistently miss formatting standards while focused on content logic. Dedicated passes prevent this.

## The `/linear` five-command lifecycle

The five commands map to how work actually moves through a board:

```
/linear:plan-work  →  create an issue
/linear:next-steps →  see what needs doing
/linear:start      →  branch, implement, PR
/linear:fix        →  address review feedback
/linear:finish     →  merge, clean up, Done
```

Each command knows about Linear statuses, GitHub PRs, and git branches. The agent moves issues through Backlog → Todo → Doing → In review → Done automatically as work progresses.

Issues come in two sizes: **stories** (one PR) or **epics** (a parent issue with sub-issues, when several stories serve a common purpose smaller than the Vision). `/linear:plan-work` asks the sizing question and routes accordingly. See [Epics and stories](/reference/epics-and-user-stories) for the full mapping.

## How a run works

The simple way is one card while you watch: `/linear:start <card>` works it in your own session and folder, and you see each step. The other way is cards built side by side in the background while you make quick changes in your own session. With no card named, `/linear:start` runs Todo that way, and these rules hold for it:

- **Own folder per card.** Each card is built in its own worktree, a separate folder with its own branch, so one card's edits never land in another's commits.
- **A set number at a time.** `parallel-sessions` in `.stride.json` sets how many cards build at once, not whether you watch: with `1`, an unattended run still builds each card in its own worktree, one at a time. Stride decides the order. See [`.stride.json`](/reference/stride-json).
- **Tested combined with `main`.** Before a card merges, stride tests it combined with `main` as it stands, including commits you pushed meanwhile, and fixes any clash first.
- **Your folder is left alone when it's busy.** A finishing card doesn't touch your folder when it holds uncommitted changes or commits you haven't pushed, is on a branch other than `main` or the card's own, or can't fetch.
- **App changes go in a new session.** The session running the cards is busy waiting on them, so quick changes to your app go in a second session. Start Claude Code in a new terminal in the same folder, `/commit` after each change, and run `git pull --rebase` when a push is refused.

[Foreground loop, background structure](/patterns/foreground-loop-background-structure) sets out the two lanes, and [`/parallel-sessions`](/skills/parallel-sessions) runs the cards.

## Review on the fly

`/linear:start` has a built-in review checkpoint — it opens the new PR's diff (in diffity, when installed) before you approve. But you don't have to wait for it: **`/diffity-diff` opens a visual diff of your working tree at any point**, so you can review your changes whenever you want, not only when stride prompts you.

The full diffity command family — all run against your local repo; most open a view in the browser, while the resolve commands read comments and edit your code:

| Command | What it does |
|:--------|:-------------|
| **`/diffity-diff`** | Open the diff viewer on your working-tree changes (or any ref / PR URL). |
| **`/diffity-review`** | Get an AI code review of the current diff, left as inline comments in the viewer. |
| **`/diffity-resolve`** | Read the open comments on the diff (yours or the review's) and make the code fixes. |
| **`/diffity-tree`** | Browse the whole repo as a file tree and comment on any file — not just what changed. |
| **`/diffity-resolve-tree`** | Read the comments left in the tree browser and make the code fixes. |
| **`/diffity-tour`** | Create a guided, step-by-step walkthrough of the codebase to answer a question or explain a feature, with highlighted code. |
| **`/diffity-learn`** | Start a project-driven learning journey for a technical topic — taught through real projects and tours, at your pace. |

The first five stay within review — view a diff, browse the whole repo, leave comments (by hand or via the AI review), and resolve them. The last two go beyond review into code tours and guided learning.

The `/diffity-diff` path and the checkpoint are complementary — `/diffity-diff` for on-demand review of uncommitted work mid-implementation, the `/linear:start` checkpoint as the gate before a PR ships. (Jumping straight to `/linear:finish` skips that checkpoint's auto-open, so `/diffity-diff` is how you review on your own terms regardless.) It's for reviewing your own working changes in-flow — not a replacement for formal PR review. diffity is optional; see the [install guide](/install) for setup.

### Comment on the diff, then resolve

The diff in the browser isn't read-only — you can **change the code by talking to it**. Click a line, type what you want in plain English — *"rename this variable"*, *"use Foo, not P"*, *"this sentence is unclear"* — and leave it as a comment, the same way you'd comment on a teammate's pull request. Then run **`/diffity-resolve`**: it reads your open comments, makes each change in the code, and marks the thread resolved. Refresh the view and the fixes are there.

That turns review into a loop you drive without leaving the browser:

1. **Open the diff** — `/diffity-diff`, or the diff `/linear:start` already opened at its checkpoint.
2. **Leave comments** — click any line and say what you want changed.
3. **`/diffity-resolve`** — the agent applies every open comment as a code change and resolves the threads.
4. **Re-review** — refresh and repeat until it reads right.

<mark>You don't hand-edit the change to fix a small thing — you point at where you spotted it and describe the fix.</mark> The comments are the instructions; resolve is the agent carrying them out. `/diffity-resolve-tree` does the same for comments left in the file-tree browser (`/diffity-tree`) rather than on a diff.

## The cross-model feedback loop

`/linear:plan-work` checks every draft with three fresh reviewers before filing it. It can also send drafts to ChatGPT via OpenRouter for a second opinion. Three voices — Claude proposes, ChatGPT challenges, you steer — sharpen the issue through cross-model perspectives.

This requires an OpenRouter API key. See the [install guide](/install) for setup.

## What the install script does

When you run `npx github:webventurer/stride`, the script (`bin/install.mjs`) does four things:

1. **Copies files** into your project's `.claude/` directory — skills, commands, hooks, tools, and supporting docs. It also adds a stride section to your `.gitignore`, and with `--agent codex` it generates `.codex/`
2. **Sets permissions** — makes the hook scripts executable
3. **Merges settings** — if you already have a `.claude/settings.local.json`, it asks before merging. If you say no, the file is not touched. If you don't have one, it creates one that blocks bare `git commit`, sends the design principles with every prompt and denies the Linear MCP tools
4. **Prints a summary** — shows what was installed and which commands are available

The merge is additive — it adds stride's hooks alongside your existing config using a deep merge with deduplication. It never removes or overwrites your existing settings.

**If something goes wrong:** the script only writes inside your project. Run `stride-uninstall` or delete the installed subdirs to remove everything. There are no global side effects.

## Customising

The "no lock-in" promise means you can change anything. Here's what's safe to edit and what to be careful with:

| What | Safe to edit? | Notes |
|:-----|:--------------|:------|
| Commit prefixes | Yes | Edit `.claude/skills/commit/SKILL.md` — change the prefix table |
| Commit message rules | Yes | Edit `SKILL.md` and `WORKFLOW.md` — your rules, your standards |
| Linear command behaviour | Yes | Edit files in `.claude/commands/linear/` — each command is a standalone markdown file |
| Hook scripts | Yes | Edit or remove scripts in `.claude/hooks/` — update `.claude/settings.local.json` to match |
| Foundational docs | Yes | Edit `.claude/stride/docs/` — these shape the agent's understanding |
| Settings deny list | Yes | Add your own deny rules to `.claude/settings.local.json` |
| Adding new skills | Yes | Create a new directory under `.claude/skills/` with a `SKILL.md` — Claude Code auto-discovers it |

**Pulling upstream updates:** there's no automatic upgrade path. If you want to pick up changes from stride, re-run the install script. It removes what the last install wrote before copying the new files, and asks first about any file you changed. [Installing again](/install#installing-again) sets out what stays. For heavy customisation, fork the repo and maintain your own version.

## Why markdown

Every file is readable, editable, and version-controlled. You can:

- **Read** the full methodology before installing
- **Customise** any rule or workflow to match your team's standards
- **Fork** the skills and evolve them independently
- **Review** changes to the skills in pull requests, just like code

There's no black box. The agent's instructions are your instructions.
