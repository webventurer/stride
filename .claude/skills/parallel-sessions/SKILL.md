---
name: parallel-sessions
description: Run a batch of independent jobs (captures, transcripts, reviews, audits) as parallel side sessions, a set number at a time, each committing only its own work. Use when the user has several jobs that don't depend on each other and wants them run at once. Triggers on "parallel sessions", "run these in parallel", "batch these jobs", "side sessions".
---

# Parallel sessions

> Start every job's session on one "go" from the user, and let the sessions queue themselves through a fixed number of slots, so no more than N run together and each commits only its own files.

---

## The governing principle

> Independent jobs run as parallel sessions, a set number at a time, each committing only its own work.

---

## When to use

- The user has several jobs that don't depend on each other: recordings to capture, notes to transcribe, docs to review
- Each job's output is a set of paths that can be named before the job starts

## When NOT to use

- The jobs depend on each other's results: run them in order instead
- One job, or jobs small enough to finish in this session

---

## Quick reference

<mark>**Settle the batch and wait for "go", start the sessions in one turn, and let the slot store hold the limit.**</mark> A side session that can't claim a slot waits and retries; a `claude -p` session is started by the launcher only once it holds one. The coordinator or the launcher releases the slot of a session that exits, and a claim that is never renewed lapses as the backstop, so the batch never jams.

**While a batch of stride cards runs, the coordinator changes no project file.** When the user asks for a change, it tells them to open a new session for it, so the coordinator stays free to run the cards, as [While a batch of stride cards runs](#while-a-batch-of-stride-cards-runs) sets out.

| Piece | What it does |
|:------|:-------------|
| **The coordinator** | This session: settles the batch, shows it for "go", writes each brief, starts every job session in one turn, hears from each, checks each commit, sends work back and reports |
| **A job session** | Claims a slot, does its one job, commits only its named paths and leaves none of them uncommitted, messages the coordinator when its work is ready, releases the slot, and stops once the coordinator says its work is done |
| **The slot store** | One folder for the whole batch; [`scripts/slots.py`](scripts/slots.py) claims, renews, releases and shows the slots |

---

## Process

### 1. Settle the batch

Before anything starts, settle the six things every batch needs. Take what the user's message already says, and ask about the rest in one question:

| What | Example |
|:-----|:--------|
| **The mission** | What the batch is for and the limits it must keep, in the user's words, such as "get the shop ready to sell in euros; existing stock files keep loading". Take it from the user's message; when the message gives none, the job is the mission |
| **The job** | The skill or instructions each session runs, such as `/capture-recording` on one recording |
| **The items** | The folders or files, one job each |
| **How many at once** | Suggest 3 |
| **The mode** | Shared checkout or one worktree per job; suggest one from the table below |
| **The model** | One per job: Sonnet for focused work where the plan is known, Opus where the plan is worked out during the work, as [the chain of command](reference/chain-of-command.md) sets out; suggest it rather than ask. Its effort and advisor setting, which differ by how the job is started, come from [the chain of command config](reference/chain-of-command-config.md) |

| Mode | Suggest it when | How the sessions work |
|:-----|:----------------|:----------------------|
| **Shared checkout** | The jobs only create new files, such as transcripts or captures | Every session works in the main checkout with worktree isolation off; commits land on its current branch |
| **One worktree per job** | The jobs change existing code | Each session works on its own branch in its own worktree; the coordinator merges each finished branch into `main` |

`/parallel-sessions /capture-recording on ~/Webinars, 2 at a time, shared checkout` settles all but the model, which you suggest, so ask nothing. `/parallel-sessions on ~/Webinars` settles only the items, so ask the job, how many at once and the mode together.

### 2. Show the batch and wait for "go"

Show one summary: the six settled values, including any the user's message gave, then one line per item with the job's state, read from the new files that job creates:

| State | When |
|:------|:-----|
| **Done** | Every new file the job creates already exists |
| **Partly done** | Some of them exist, as when an earlier session stopped part-way |
| **Not started** | None of them exist |

A job that changes existing files, as in one worktree per job, is never marked done, because its files exist before it runs; leave it unmarked for the user to judge. Suggest starting the items not started, and ask whether to rerun each partly done one.

Start nothing until the user says "go". The "go" confirms the job, how many at once, the mode and the models as well as the items, and the user can drop or keep any item first.

When `/linear:start` runs a batch of cards, it settles the six values itself and, in unattended mode, gives the "go" itself, so the batch starts without a question. A batch of cards runs its jobs always as background `claude -p` sessions, even when a side-session tool exists: only the worktrees the skill makes get stride's settings.

### 3. Write one brief per job

Copy [BRIEF.md](BRIEF.md) once per job and fill it in: the mission, word for word, the job, the exact paths it may write, the holder name (the job's name, unique in the batch), the slot store, the limit, the commit route for the mode and the coordinator's session name, this session's name as `ListAgents` gives it. Name every path up front: the coordinator checks each commit against them.

Fill the brief's screenshots rule from the repo's `screenshot-tool` setting: run `uv run .claude/tools/linear_cli.py screenshot-tool`, and when its `screenshot-tool` value is a name, put that name in the rule of every brief. When the value is `null`, delete the rule, so the brief reads as it did before the setting existed. A setting that isn't a tool's name makes the command refuse it: show its message and stop.

A job running a stride card is the exception: its brief names the card in place of a path list, because the card's own "What we'll do" says what the job may change, and a card often mentions files it doesn't change. Everything below that checks paths against the brief, the commit check in step 5 and the report in step 6, applies to jobs that aren't a stride card; a card job's files are checked as step 5 sets out.

A question you can already see in a job, such as a choice that turns on another job, is cheapest settled in its brief. Settle it only with an answer that keeps every part of the mission: a default that would break one part, such as pounds for a branch that sells in euros, is not settled. Take it to `/advisor`, then to the user if the advisor can't settle it. A question you settle here goes on the list of [settled decisions](#5-watch-and-check).

The slot store defaults to `work/slots` under the main checkout. The script finds that folder from git even inside a worktree, so every session reaches the same store. Give `--store` an absolute path only to use a different one.

**Everything the batch keeps lives under `work/` in the main checkout,** so the user and any coordinator find it in one place. Each batch has its own folder, `work/runs/<batch>/`, where `<batch>` is the time the batch's "go" was given, as `YYYYMMDD-HHMMSS`. The coordinator makes the folder at the "go" and never reuses a folder that exists, so a later batch never overwrites an earlier one. In a [run through Todo](../../commands/linear/reference/batches/todo-run.md), or an unattended run through an epic, the cards each fill starts are a batch of their own, and each batch's `progress.md` opens with the line `Run: <the run's first batch folder>`, which tells the run's folders from an earlier run's.

| Path | Holds |
|:-----|:------|
| `work/runs/<batch>/progress.md` | A markdown table with one row per job: holder name, model, branch, log path and, in the last column, state. The launcher finds a row by its holder name and writes over its last cell |
| `work/runs/<batch>/briefs/<holder name>.md` | Each job's brief |
| `work/runs/<batch>/decisions.md` | One line for each decision the coordinator settled, as [step 5](#5-watch-and-check) sets out |
| `work/runs/<batch>/logs/<holder name>.jsonl` | Each session's log, with its errors in `<holder name>.err` and a resumed session's log in `<holder name>.resume-<n>.jsonl` |
| `work/runs/<batch>/slots.txt` | Each `slots.py status` reading the coordinator takes, with the time of each |
| `work/slots/` | The slot store, shared by every batch so one limit holds for all |
| `work/stage-times/` | The record of how long each stage of each merged card took, written by [`scripts/stage_times.py`](scripts/stage_times.py); `uv run .claude/skills/parallel-sessions/scripts/stage_times.py report` shows where the time goes |

Add `/work` to the shared exclude file, `$(git rev-parse --git-common-dir)/info/exclude`, so git never sees it. Write the progress file before starting any session, with every job waiting for a slot, and update a job's row each time its state changes: working, sent back, ready, stalled, "exited, waiting to be resumed", merged, canceled, sent back to planning, waiting on the user, or failed. It is what the user opens to see the batch, and what a new coordinator reads to pick the batch up: a new coordinator takes the newest folder under `work/runs/`. When that folder's `progress.md` names a run, it reads every batch folder of that run, so it finds every card still running and the whole list of started cards: every card with a row in any of them.

### 4. Start every session in one turn

Start one side session per job, all in the turn the user's "go" begins, each with its own brief and nothing else. The app only lets a session be started on a turn the user began, so a session can't start another later; starting them all at once is what lets the slot store, not the user, decide when each one runs.

**A run through Todo, or an unattended run through an epic, starts its cards fill by fill,** as slots free. Its card jobs are background `claude -p` sessions, which can start after the turn the first "go" began has ended. The launcher reads its job list once, so each fill gets its own batch folder and its own launcher, following the steps below, and the shared slot store keeps one limit across the launchers. The store knows a job by its holder name, so each holder name is unique across every fill of the run, such as the card's identifier.

As you start each session, note its name from `ListAgents`, which is how you message it, and ask `SendMessage` for one notice when it next goes idle or exits (`notify_when_idle`), so a session that stops without messaging still reports. Ask again whenever you send a session back or resume it.

#### As a sub-agent of this session

A card job can also run as a sub-agent of this session, started with the Agent tool. Start it on the soldier's model, chosen as for a background session (`sonnet` where the plan is known, `opus` where it is worked out during the work), and ask for high effort. Give it the filled-in [brief](BRIEF.md) as its whole prompt, so it follows the same rules as a side session: it may call the advisor once, after its work and checks are finished and before its ready message, and brings every other question to you. A sub-agent started without a model runs on this session's own model, which is dearer than a soldier's. The usage report shows each soldier's model and advisor calls, sub-agent builders included, when you give it this session's log: `uv run --no-project --python '>=3.11' --with click python .claude/skills/parallel-sessions/scripts/measure_run.py work/runs/<batch> --session <this session's log file>`.

#### Without a side-session tool

When this session can't start side sessions, start each job as a background `claude -p` session instead. [`scripts/launch_jobs.py`](scripts/launch_jobs.py) starts them: it claims each job's slot first and starts that job's session only once it holds one, so a session never waits for a slot. The session finds its claim held, runs its brief and messages you like a side session, and it ends when this session ends, so keep this session open until the batch is done.

1. **Make each job's checkout.** In worktree mode, find the main checkout from git, as the parent of `$(git rev-parse --git-common-dir)`, the way the slot store does, so a coordinator running inside a worktree doesn't nest new ones in its own. Make sure the main checkout ignores `.claude/worktrees/`, adding `/.claude/worktrees` to the shared exclude file (`$(git rev-parse --git-common-dir)/info/exclude`) when it doesn't, then add one worktree per job from `origin/main` at `.claude/worktrees/<holder name>` in the main checkout, beside the app's own session worktrees. A stride card whose branch already exists, such as one sent back to planning after its build began, gets its worktree on that branch instead, so the job carries on from the work and the pull request it holds. In shared checkout mode, every session runs in the main checkout; skip to step 4.
2. **Link in what git doesn't carry.** A new worktree has no git-ignored files, so the commands, tools and settings the job's skills read are missing. Run stride's linking script for each worktree, with both paths absolute:

   ```bash
   "<main checkout>/.claude/tools/link_stride_install.sh" "<main checkout>" "<worktree>"
   ```

   When the main checkout has a `.stride.json`, the worktree needs it too: it holds the Linear project, its key and the `unattended` setting a stride card's job reads. Share it the way `/linear:start --worktree` does:

   ```bash
   "<main checkout>/.claude/tools/share_stride_settings.sh" "<main checkout>" "<worktree>"
   ```

   If it exits non-zero, report it and don't start that job: without the settings, the job's first Linear call fails.
3. **Check git sees nothing new.** `git status --porcelain` prints nothing in each worktree, and nothing new in the main checkout.
4. **Start the launcher in the turn the "go" begins,** in the background. Write `work/runs/<batch>/jobs.json` first: a list with one entry per job, in the order they should start, giving the job's `holder` name, `checkout`, `brief`, `model`, `effort`, `log` and `errors` as absolute paths or names. Then run, from the main checkout:

   ```bash
   uv run --no-project --python '>=3.11' --with diskcache --with click \
     python .claude/skills/parallel-sessions/scripts/launch_jobs.py \
     --limit <N> --progress work/runs/<batch>/progress.md \
     work/runs/<batch>/jobs.json \
     > work/runs/<batch>/launcher.log 2>&1
   ```

   Give it the batch's `--store` and `--expiry` when the batch sets them. The launcher starts each job's session in its checkout on its model and effort, with the advisor off and billed to the user's plan, as [the chain of command config](reference/chain-of-command-config.md) sets out, with its log in `work/runs/<batch>/logs/`. When none is free it waits and checks again every 15 seconds, so a job starts within a minute of any slot freeing. It frees a job's slot when that job's session exits, whatever its exit code.

   **The launcher resumes a session that a lost connection cut off.** A session that exits with a non-zero code and a connection message in its log's last line or its `.err` file, such as "Can't reach the API server", is resumed by its session ID with a message telling it to check what it has already committed. It is resumed whether or not it had reported ready, and a session whose log holds no session ID is started again from its brief. The launcher waits before each resume, holding no slot: 5 minutes before the first, then three times as long before each next one (`--resume-wait` sets the first), so an outage of hours doesn't use up the tries. It resumes at most 5 times (`--resume-tries`), and the first run doesn't count. A resumed session starts only once the launcher holds a slot for it, as a first run does, and its log is `<holder name>.resume-<n>.jsonl`. Any other non-zero exit, or a job out of tries, is set to `failed` in its row of `progress.md` and printed to `launcher.log`; its final line and exit code count it. An exit with code 0 is left alone. A launcher that is stopped leaves the claims it holds to lapse at their expiry.

   **The launcher stops a shell command that hangs.** At each check, every 15 seconds (`--poll`), it reads each running session's current log, the resumed one after a resume. A shell command counts as running from its call until its result appears, and each is judged on its own by the `elapsed_time_seconds` its `tool_progress` lines carry. One still running at 5 minutes (`--stall-limit` sets it in seconds) is stopped with every process it started, while the session, its other commands and its background tasks run on, so the session sees the command fail and carries on. The limit sits under Claude Code's own 10-minute cap on a shell command, which is where a hung command would otherwise end. The launcher sets the job's row to `stalled`, unless it is already merged, canceled or failed, and writes `<holder> stalled: stopped after <seconds> seconds: <the command's first line>` to `launcher.log`. A sub-agent that runs long is not a shell command, so it is never stopped.

   Every line of a session's log is JSON carrying the session's ID as `session_id`, which is what resumes it; errors go to the separate `.err` file so they don't break the JSON. Each session shows up in `ListAgents` under a name taken from its checkout's folder, once the launcher has started it: note it and ask for its idle notice, as for a side session.

   **Watch `launcher.log` for stalls,** started in the same turn, so a stall reaches you as a notice without the user asking. Run this with the Monitor tool at its longest timeout, and start it again each time it expires until the batch is done:

   ```bash
   tail -n 0 -F work/runs/<batch>/launcher.log | grep --line-buffered ' stalled: '
   ```
5. **Give the user the progress file's full path,** since these sessions don't appear in the app's sidebar; the logs are beside it in `work/runs/<batch>/logs/`.

### 5. Watch and check

While sessions run, `status` shows who holds each slot. Append each reading, with the time you took it, to `work/runs/<batch>/slots.txt`:

```bash
uv run --no-project --python '>=3.11' --with diskcache --with click \
  python .claude/skills/parallel-sessions/scripts/slots.py --limit <N> status
```

Give every `slots.py` command the batch's own `--limit`, as here: with a lower one it can't see or free the slots above it.

The launcher frees the slot of each `claude -p` session it started when that session exits. When a side session, or a `claude -p` session you resumed, exits holding a slot, release its slot at once with `slots.py --limit <N> release <holder>`, before anything else, so the next waiting job can claim it. An idle notice releases nothing: a job that is only idle is still waiting for its go and keeps its slot. Whether or not it still held a slot, when a job's session exits before its card has merged, set the job's row in `work/runs/<batch>/progress.md` to "exited, waiting to be resumed"; a job already marked merged, failed, canceled or sent back to planning keeps that state, as does a held card marked "waiting on the user". A session cut off by a connection error is the launcher's to resume, so leave its row alone: the launcher marks it failed once it has run out of tries.

When a stall notice arrives, the launcher has already stopped the command. Message that job's session: name the command, say it was stopped after running past the stall limit, and tell it to do that step again with a time limit, or another way. Then set the job's row back to working.

Each session messages you when its work is ready, when it hits an error it can't fix, and when it has a question about its job's purpose or scope. As each job's work is ready:

In a run through Todo, or an unattended run through an epic, "the batch" in these rules means every card still running in the run, whichever fill started it.

- For a job that isn't a stride card, check its commit holds only the paths its brief named (`git show --stat <commit>`), and report any that doesn't. Then check nothing is left uncommitted in those paths: run `git status --short --untracked-files=all -- <the brief's paths>`, in the job's worktree in worktree mode, and when it prints anything send the job back with the leftover files, except any the job reported it didn't write, since a job is done only when every file in its paths that git doesn't ignore is committed. For a stride card's job, list the pull request's files with `gh pr diff <number> --name-only` and report to the user any file the card's "What we'll do" doesn't call for, before you tell the job to run `/linear:finish`. A card's job has no path list, so also run `git -C <the job's worktree> status --short --untracked-files=all` and, when it prints anything, send the job back with the leftover files before you give the go
- In worktree mode, before each merge after the first, build the code as it will look merged with `main` in a scratch worktree and run the project's checks and tests on it. Cards in one batch start from the same `main`, so each one's checks ran without the others' changes. A fresh worktree has no git-ignored files, so link stride's install into the scratch worktree with `link_stride_install.sh` and, when the main checkout has a `.stride.json`, share it with `share_stride_settings.sh`, both as in step 4. If either exits non-zero, report it and don't run the check: the failure would be the missing settings, not the code. Remove the scratch worktree afterwards the way a job's worktree is removed, below: the merge-check scratch worktree follows the same rules, so stop anything you ran in it and delete any file you wrote in it first
- If that fails, send the failure back to the job's session rather than fixing it yourself, so the session that wrote the code fixes it and its own checks cover the fix
- If the job's session has already exited, for a reason other than a connection error the launcher resumes, resume it in its worktree with the message (`claude -p --resume <session-id>` for a `claude -p` session, with the environment, model, effort and permission options it started with, the ID taken from its log's `session_id`, and its log in `work/runs/<batch>/logs/<holder name>.resume-<n>.jsonl`). The message tells it to claim a slot before it carries on, and you resume an exited job only when `slots.py status` shows a free slot. Until one is free, give the go to a card whose job holds a slot, so each merge frees one, and no job waits for a slot that only its own merge could free.
- For a job that isn't a stride card, once it passes, merge its branch into `main` in worktree mode; in either mode, then tell the session its work is done
- **A job running a stride card** opens a pull request instead of leaving a branch for you to merge, and its own `/linear:finish` does the merge, so the card's merge checks still run. Take these jobs one card at a time: build its branch merged with `main` as it stands now and run the checks on it, then tell its session to run `/linear:finish`, naming every card of the batch in that message because step 12 of the finish needs them (in a run, every card it started that has not merged, ended Canceled, been sent back to planning or failed, held cards included), in interactive mode only once the user has approved its pull request. Check the next card's branch only once the job reports that its merge has landed, so no two cards are checked against the same `main`. When a card's pull request changes a file that an already-merged card of the batch also changed (in a run, any card merged since this one started, whichever fill started either), tell the job session of the card that merges second to merge `main` into its branch, fix any clash keeping both cards' lines, rerun its checks and message you again; you give the go only after that message. When both cards changed the same line, the session asks you, and you ask the user, because which card's wording wins is a choice only the user can make. A card job that reports a question instead of a pull request leaves its card out of the batch: report the question to the user and merge the rest. A card job that reports its card Canceled leaves it out of the batch the same way, but it is finished, not failed: set its row in `progress.md` to "canceled", give it no go, never resume it, and merge the rest. A card job that reports its card [sent back to planning](../../commands/linear/reference/cards/comment-or-send-back.md#sending-a-card-back) leaves the batch too: set its row to "sent back to planning", give it no go, never resume it, and list it in the report with the command its comment names
- **Pass a merged card's lessons to the cards still running.** A card job sends the result of `/linear:finish` step 12 as soon as that step is done. As soon as it arrives, and before anything else, message the session of each batch card not yet merged that got a lesson comment, naming the merged card. A session whose pull request is open reads its card's comments, acts and replies, and you check its branch and give its go only after that reply. A held card whose session has stopped gets the news in the message that resumes it
- **Hold a card with an unanswered lesson question.** A batch card holding a **Lesson question from** comment with no later comment starting `Answer:` gets no go to merge. Report the question, or in a run through Todo hold it for the final report, and carry on with the other cards. In an interactive batch, when only held cards remain, tell each one's session to release its slot and stop, and set its row in `progress.md` to "waiting on the user"
- **Hold a card whose files the person is editing by hand.** Just before giving a stride card's job its go to merge, check the files its pull request changes against the files the person has changed in the main folder and not yet pushed: `gh pr diff <number> --name-only | uv run .claude/tools/hand_work.py overlap <main checkout>`. The check reads the main folder at that moment, so a file the person began editing after the batch started still holds the card. When it prints a file, withhold the go and name the file in your report; give the go once the command prints nothing, which is once the person has pushed that work. When `gh pr diff` itself fails, the pipe prints nothing too, so run `gh pr diff` on its own first and give no go until it succeeds
- **In an unattended run, a held card gives up its slot at once.** Whether a lesson question or hand work holds it, message its session to release its slot and stop; releasing the slot yourself isn't enough, because a job whose renewal fails claims again. Set its row in `progress.md` to "waiting on the user": it has left its slot, and the run's end doesn't wait on it. At each fill, check whether its hold has cleared (a comment starting `Answer:`, or the files pushed). Once it has, resume the job in the next free slot, before any new card starts, telling it to claim a slot first, then check its branch and give its go. Once resumed it counts as running again. A card still held when the run ends goes in the final report with its pull request and what it waits for
- **Prove the merge is safe for the person's work.** After a card's merge lands, and before telling the person it is safe to pull, run `uv run .claude/tools/hand_work.py replay <main checkout> <main checkout>/.claude/worktrees/replay`. It builds a scratch worktree at `origin/main`, with the card's merge in it, replays the person's unpushed commits there, checks their uncommitted changes still apply, and removes the scratch worktree. It prints `clean` or `conflict:` and each file that clashed; put that line in your report. It never changes the main folder's files, `HEAD`, index or stash
- Remove a job's worktree and archive its session only after that job's exit notice has arrived: a session removed while it winds down is killed. Remove the worktree with `git worktree remove <path>`, which refuses when anything in it is uncommitted. When git refuses, leave the worktree where it is, list what is uncommitted with `git -C <path> status --porcelain` in your report to the user, and remove nothing until the user says. Take care not to use `remove_card_worktree.sh` for a job's worktree: it forces the removal. For a stride card's job, remove only the worktree folder: its `/linear:finish` already deleted the card's local and remote branches, and a branch it kept (the summary names it) stays for the user

  A job's brief has it remove any scratch copy it made before it reports ready. A job that exits without doing so leaves one, whatever state it ended in, so after the exit notice list `git worktree list` for each scratch copy, a folder under `.claude/worktrees/` whose name starts with the job's holder name followed by `-`, and remove each one with `git worktree remove <path>`, in either mode: in shared checkout mode the job has no worktree of its own, but its scratch copies are still there to remove. A scratch copy git refuses to remove gets the same answer as a job's worktree: leave it, list what is uncommitted, and remove nothing until the user says.

In a run through Todo, put no question to the user mid-run: post it on its card as a comment, leave that card out of the batch, merge the rest and hold the question for the run's final message, as [Todo run](../../commands/linear/reference/batches/todo-run.md) sets out.

Before you put any question to the user, call `/advisor` and record what it said. Ask the user only what the advisor can't advise on: a job's purpose or scope, or something only the user knows. Name which of the three the question is; if it is none of them, such as a choice between two designs, take the advisor's recommendation instead of asking. See [the chain of command](reference/chain-of-command.md).

**Record each decision you settle, and leave it for the report.** A settled decision is a question you answer in the user's place: one a job asks, one you settle in its brief, or one you settle on the advisor's recommendation. As you settle it, add one line to `work/runs/<batch>/decisions.md` naming the card (or the job's holder name, in a batch that runs no cards), the question and the answer. Send the user no message about it then. Running the batch, such as sending work back, resuming a job or choosing a model, is not listed.

Never merge work that fills in something only the user can give with a guessed value, such as a made-up interest rate: keep it off `main` until the user answers.

The question reaches the user with none of the context the batch has built up, so it carries the four labelled parts in order, as [asking the user](../../commands/linear/reference/shared-rules/asking-the-user.md) sets out. Put anything the user would be approving without knowing, such as a card line a session already added, in The gap.

### 6. Report

Tell the user which jobs committed, which ended without a commit (a session that died, or a job that failed), which cards ended in Canceled because their work was already done, which were sent back to planning, each with its `/linear:plan-work <card>` command, and any commit from a job that is not a stride card that touched a path outside its brief. Leave `work/runs/<batch>/progress.md` showing each job's final state.

List every line of `work/runs/<batch>/decisions.md`, and say the user can overrule any of them by saying what they want instead; stride changes no merged work by itself. When nothing was settled, say so. In a run through Todo, or an unattended run through an epic, a batch lists no decisions of its own: the run's final report does.

**A batch that isn't part of a run reports once every job is merged, canceled, sent back to planning or waiting on the user and every session has exited,** then ends the session. Put any question for the user last, after the report and the progress file's path, so the question is the last thing the session says. A notice that arrives after the question, such as a session exiting or a background task finishing, changes nothing the user needs: handle it without a word to the user, and if you must reply, end on the question again. A `claude -p` coordinator exits when its final turn ends with nothing left running. A run through Todo, or an unattended run through an epic, doesn't wait for a batch to finish: it reports each merged card as it merges and ends the session only after its final report. So no batch's report puts a question to the user: the run's final message carries every question.

---

## While a batch of stride cards runs

From the batch's "go" until the batch's report in step 6, the coordinator changes no file in the project and makes no commit, other than its own run work: briefs, progress and logs under `work/`, the job worktrees, the check before each merge and the merges themselves. In a run through Todo, or an unattended run through an epic, the rule runs on until the run's final report in [Todo run](../../commands/linear/reference/batches/todo-run.md), so it also holds between one fill and the next. It applies to a batch of stride cards only, not to batches such as captures or transcripts.

When the user asks for a change to the project's files, the coordinator doesn't start it. It replies in one or two sentences that it is running cards, that the change belongs in a new Claude session opened in the same project, and the user's request word for word, ready to paste there.

- **Turned down:** "make the button smaller", "fix the typo in the README", `/commit`, `/linear:quick tighten the heading`, and growing the Vision with `/vision-evolve`
- **Carried out:** a status question, an answer to a card's question, filing a new card or revising one with `/linear:plan-work` (it writes to the board only), and stopping the run
- **Carried out:** approving a card's pull request, or sending its review feedback to that card's job, which fixes it in its own worktree; the coordinator never edits a project file itself
- **Carried out:** the coordinator's own run work under `work/`, in the job worktrees and in the scratch worktree for the check before a merge

**When the user asks for a change to a card,** the coordinator never edits its title or description. It follows [comment or send back](../../commands/linear/reference/cards/comment-or-send-back.md):

- **Every promise still asks what it asked,** such as a clearer wording or an edge case settled: post a clarifying comment on the card, and tell the job building it to read its comments before it goes on
- **A promise is added, dropped or changed on a card being built:** tell its job to stop and send the card back. Once the job has exited, look at the card, and post the comment and move the card yourself only if the job didn't
- **The card hasn't started:** point the user to `/linear:plan-work <card>`, or run it when they ask you to

In an interactive run, after the final report, the session takes any request again.

---

## The slot store

| Command | Does | Exit code |
|:--------|:-----|:----------|
| `claim <holder>` | Takes a free slot, or reports the one the holder already has | 0 with a slot, 1 when none is free |
| `renew <holder>` | Pushes the holder's claim back to a full expiry | 0, or 1 when the claim has lapsed |
| `release <holder>` | Frees the holder's slot | 0, or 1 when it held none |
| `status` | Lists each held slot, its holder and when the claim lapses | 0 |

Options, given before the command: `--limit` (default 3), `--expiry` in seconds (default two hours) and `--store`. Every session in a batch must use the same `--limit` and store.

A claim is a single atomic add in the store, so when several sessions claim at the same instant, each slot goes to exactly one of them. A claim that isn't renewed lapses at its expiry, which frees the slot of a session that died.

---

## Dependencies

- `uv` — runs the script with `diskcache` and `click` without installing them
- `diskcache` — the SQLite-backed store, safe across separate processes
- `click` — the command line

## Tests

The tests for `slots.py`, `launch_jobs.py`, `measure_run.py` and `stage_times.py` live in stride's own repository, beside the skill's source, and run with `pnpm test:py` there. An install leaves them out.

---

## Cross-references

| Doc | Relationship |
|:----|:-------------|
| [commit](../commit/SKILL.md) | The commit route a job session uses |
| [A batch runs on a chain of command](reference/chain-of-command.md) | Which rank and model does what in a batch, and which decisions reach the user |
| [Each rank's model, effort and advisor setting](reference/chain-of-command-config.md) | The settings each rank runs on, the flags that apply them, and how to read a soldier's cost |
| [Two tests find each rank's sweet spot and keep the user out of the weeds](reference/testing-the-chain-of-command.md) | How questions are tested to stop at the right rank, and how the soldier's sweet-spot effort is found |
| [What each Claude model costs per million tokens](reference/model-costs.md) | The rates a rank's model is chosen and a card's cost is judged against |
