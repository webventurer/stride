import { ok, strictEqual } from "node:assert";
import { execFileSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(path) {
  return readFileSync(join(strideRoot, path), "utf8");
}

function inOrder(text, markers) {
  let at = -1;
  return markers.every((marker) => {
    at = text.indexOf(marker, at + 1);
    return at !== -1;
  });
}

const skill = read(".claude/skills/parallel-sessions/SKILL.md");
const brief = read(".claude/skills/parallel-sessions/BRIEF.md");

describe("a /parallel-sessions job running a stride card", () => {
  it("gets the main checkout's .stride.json in the worktree the skill makes", () => {
    ok(
      inOrder(skill, [
        "#### Without a side-session tool",
        ".claude/tools/link_stride_install.sh",
        ".claude/tools/share_stride_settings.sh",
        "**Check git sees nothing new.**",
      ]),
    );
    ok(skill.includes("report it and don't start that job"));
  });

  it("leaves the worktree with .stride.json linked and git status clean", () => {
    const base = mkdtempSync(join(tmpdir(), "stride-card-job-"));
    const main = join(base, "app");
    const worktree = join(main, ".claude/worktrees/job-1");
    const git = (cwd, ...args) =>
      execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
    const tools = join(strideRoot, ".claude/tools");
    try {
      mkdirSync(join(main, ".claude/tools"), { recursive: true });
      git(base, "init", "-q", "-b", "main", main);
      writeFileSync(
        join(main, ".gitignore"),
        ".stride.json\n.claude/worktrees/\n# >>> stride (auto-managed, do not edit) >>>\n.claude/tools/\n# <<< stride <<<\n",
      );
      writeFileSync(join(main, ".stride.json"), '{"unattended": true}');
      writeFileSync(join(main, ".claude/tools/linear_cli.py"), "x");
      git(main, "add", ".gitignore");
      git(
        main,
        "-c",
        "user.email=t@t",
        "-c",
        "user.name=t",
        "commit",
        "-qm",
        "init",
      );
      git(main, "worktree", "add", "-q", worktree, "-b", "job-1");

      execFileSync(join(tools, "link_stride_install.sh"), [main, worktree]);
      execFileSync(join(tools, "share_stride_settings.sh"), [main, worktree]);

      const settings = join(worktree, ".stride.json");
      ok(lstatSync(settings).isSymbolicLink());
      strictEqual(readlinkSync(settings), join(main, ".stride.json"));
      strictEqual(git(worktree, "status", "--porcelain"), "");
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it("stops at its pull request, whatever unattended says", () => {
    const start = read(".claude/commands/linear/start.md");

    ok(
      inOrder(start, [
        "### 19. Review",
        "When this card runs as a `/parallel-sessions` job",
        "whatever `unattended` says",
      ]),
    );
    ok(brief.includes("`/linear:start` stops once the pull request is open"));
  });

  it("merges one card at a time, when the coordinator says", () => {
    ok(skill.includes("one card at a time"));
    ok(skill.includes("only once the job reports that its merge has landed"));
    ok(skill.includes("tell its session to run `/linear:finish`"));
    ok(
      brief.includes(
        "Keep your slot, renewing it at each interval, until `/linear:finish` is done",
      ),
    );
  });

  it("deletes the job's own branches and leaves the worktree for the coordinator to remove", () => {
    const finish = read(".claude/commands/linear/finish.md");

    ok(finish.includes("As a `/parallel-sessions` job, skip this step"));
    ok(finish.includes("delete_job_branch.sh <gitBranchName>"));
    ok(brief.includes("deletes its local and remote branches"));
    ok(!skill.includes("delete its local branch with the worktree"));
    ok(brief.includes("Message the coordinator that the card has merged"));
  });

  it("runs the next batch from Todo when /linear:start names no card", () => {
    const start = read(".claude/commands/linear/start.md");

    ok(start.includes("linear_cli.py start-choice --project"));
    ok(
      inOrder(start, [
        "run [`/linear:next-steps`](next-steps.md) first",
        "linear_cli.py start-choice --project",
      ]),
    );
    ok(
      read(".claude/commands/linear/next-steps.md").includes(
        "When `/linear:start` runs next-steps because no card was named, skip this step",
      ),
    );
    ok(
      skill.includes(
        "reports a question instead of a pull request leaves its card out",
      ),
    );
    for (const action of [
      "`resume`",
      "`ask`",
      "`batch`",
      "`single`",
      "`blocked`",
      "`empty`",
    ]) {
      ok(start.includes(action), action);
    }
    ok(start.includes('gives the skill its "go" itself'));
    ok(start.includes("As a `/parallel-sessions` job, run this step anyway"));
  });

  it("lets /linear:start settle a card batch and, unattended, give the go", () => {
    ok(skill.includes("When `/linear:start` runs a batch of cards"));
    ok(skill.includes("always as background `claude -p` sessions"));
    ok(skill.includes("once the user has approved its pull request"));
  });

  it("starts each claude -p session only once the launcher holds its slot", () => {
    ok(
      inOrder(skill, [
        "#### Without a side-session tool",
        "scripts/launch_jobs.py",
        "claims each job's slot first and starts that job's session only once it holds one",
        "work/runs/<batch>/jobs.json",
        "starts within a minute of any slot freeing",
        "frees a job's slot when that job's session exits, whatever its exit code",
      ]),
    );
  });

  it("has the launcher resume a connection-error exit and the coordinator only the rest", () => {
    ok(
      inOrder(skill, [
        "**The launcher resumes a session that a lost connection cut off.**",
        "resumed whether or not it had reported ready",
        "holding no slot",
        "starts only once the launcher holds a slot for it",
        "set to `failed` in its row of `progress.md`",
        "A session cut off by a connection error is the launcher's to resume, so leave its row alone",
        "for a reason other than a connection error the launcher resumes, resume it in its worktree",
      ]),
    );
  });

  it("frees an exited job's slot and keeps its worktree until the exit notice", () => {
    ok(
      inOrder(skill, [
        "The launcher frees the slot of each `claude -p` session it started when that session exits",
        "release its slot at once",
        "An idle notice releases nothing",
        "exited, waiting to be resumed",
        "a job already marked merged, failed, canceled or sent back to planning keeps that state",
        "tells it to claim a slot before it carries on",
        "resume an exited job only when `slots.py status` shows a free slot",
        "give the go to a card whose job holds a slot",
        "Remove a job's worktree and archive its session only after that job's exit notice has arrived",
      ]),
    );
  });

  it("keeps a waiting job's turn open and has a job claim again after an exit", () => {
    ok(
      inOrder(brief, [
        "A `claude -p` session ends when its turn ends",
        "keep your turn open for every wait on the coordinator",
        "renewing your slot at each interval while you hold one",
        "Wait in steps of no more than 60 seconds",
        "never in one long sleep",
        "told to carry on after your session exited, claim a slot first",
      ]),
    );
  });
});

describe("a card job with a question only the user can answer", () => {
  it("posts it on the card, tells the coordinator the card stopped and ends without waiting", () => {
    ok(
      inOrder(brief, [
        "You have a question only the user can answer",
        "post the question on the card as a comment",
        "whatever `unattended` says",
        "naming the card and saying the question is on the card",
        "without the question's text",
        "Release your slot and end your turn at once",
        "without waiting for a reply",
      ]),
    );
    ok(
      brief.includes(
        "at a question only the user can answer, the question goes on the card",
      ),
    );
    ok(!brief.includes("message the coordinator with the question instead"));
  });

  it("still asks the coordinator about the other jobs, and waits for the reply", () => {
    ok(
      inOrder(brief, [
        "a question about how the job fits with the other jobs in the batch",
        "the mission or the other jobs already answer",
        "ask it, then wait for the reply",
      ]),
    );
  });

  it("has a held job release its slot and stop without claiming it again", () => {
    ok(
      inOrder(brief, [
        "**The coordinator says your card is held:**",
        "release your slot and end your turn",
        "Don't claim the slot again",
        "unless the coordinator resumes you",
      ]),
    );
  });

  it("is the one wait on the coordinator that a card job skips", () => {
    ok(
      brief.includes(
        "A card job that has posted its question on the card ends its turn at once",
      ),
    );
  });
});

describe("the coordinator's steps for a batch of stride cards", () => {
  const step5 = skill.slice(
    skill.indexOf("### 5. Watch and check"),
    skill.indexOf("### 6. Report"),
  );
  const referenceFiles = [
    "chain-of-command.md",
    "chain-of-command-config.md",
    "testing-the-chain-of-command.md",
  ].map((name) => read(`.claude/skills/parallel-sessions/reference/${name}`));

  it("names the card in a card job's brief and checks the pull request's files against it", () => {
    ok(skill.includes("names the card in place of a path list"));
    ok(brief.includes("**Scope:**"));
    ok(step5.includes("gh pr diff <number> --name-only"));
    ok(step5.includes("the card's \"What we'll do\" doesn't call for"));
  });

  it("builds the combined check in a scratch worktree with the install linked and settings shared", () => {
    ok(
      inOrder(step5, [
        "scratch worktree",
        "link_stride_install.sh",
        "share_stride_settings.sh",
        "don't run the check",
      ]),
    );
  });

  it("releases a held card's slot at once in an unattended run and resumes it when the hold clears", () => {
    ok(
      inOrder(step5, [
        "**In an unattended run, a held card gives up its slot at once.**",
        "release its slot and stop",
        "before any new card starts",
      ]),
    );
    ok(
      step5.includes(
        "In an interactive batch, when only held cards remain",
      ),
    );
    ok(!step5.includes(". When only held cards remain"));
  });

  it("never counts a held card as running until it is resumed", () => {
    const todoRun = read(".claude/commands/linear/reference/batches/todo-run.md");

    ok(
      step5.includes(
        'as does a held card marked "waiting on the user"',
      ),
    );
    ok(step5.includes("Once resumed it counts as running again"));
    ok(todoRun.includes("as `/parallel-sessions` step 5 resumes an exited job"));
    ok(todoRun.includes("A held card is not one of these"));
  });

  it("covers every card still running in a run, with held cards told their lessons", () => {
    ok(
      inOrder(step5, [
        "every card still running in the run, whichever fill started it",
        "naming every card of the batch",
        "any card merged since this one started",
      ]),
    );
    ok(step5.includes("held cards included"));
  });

  it("lets a run start cards after the go turn, each fill with its own launcher", () => {
    ok(skill.includes("its own batch folder and its own launcher"));
  });

  it("keeps each job's holder name unique across a run's launchers", () => {
    ok(skill.includes("holder name is unique across every fill of the run"));
  });

  it("marks each batch folder with its run, for a replacement coordinator", () => {
    ok(
      inOrder(skill, [
        "Run: <the run's first batch folder>",
        "reads every batch folder of that run",
      ]),
    );
  });

  it("keeps each batch in its own folder under work/runs", () => {
    ok(skill.includes("`work/runs/<batch>/`"));
    ok(skill.includes("YYYYMMDD-HHMMSS"));
    ok(!skill.includes("YYYY-MM-DD-HHMMSS"));
    ok(skill.includes("never reuses a folder that exists"));
    for (const text of [skill, brief, ...referenceFiles]) {
      ok(!/work\/(logs|briefs)\//.test(text));
      ok(!text.includes("work/progress.md"));
    }
  });

  it("has the card that merges second merge main in before it gets the go", () => {
    ok(
      inOrder(step5, [
        "also changed",
        "merge `main` into its branch",
        "fix any clash keeping both cards' lines",
        "rerun its checks",
        "give the go only after",
      ]),
    );
    ok(step5.includes("you ask the user, because which card's wording wins"));
  });

  it("removes a job's worktree with git worktree remove and never --force", () => {
    ok(step5.includes("`git worktree remove <path>`"));
    ok(step5.includes("git -C <path> status --porcelain"));
    ok(step5.includes("not to use `remove_card_worktree.sh`"));
    for (const text of [skill, brief, ...referenceFiles]) {
      ok(!/worktree remove[^`\n]*--force/.test(text));
    }
  });

  it("has a job make its scratch copy of the repo under .claude/worktrees, named for the job, and remove it itself", () => {
    ok(
      inOrder(brief, [
        "**Scratch copies.**",
        "git worktree add --detach",
        ".claude/worktrees/<holder name>-<what it holds>",
        "stop anything you ran in it",
        "put back any tracked file you changed",
        "`git worktree remove <path>`",
        "before you report your work ready",
        "if git refuses",
      ]),
    );
  });

  it("has the coordinator remove any scratch copy a job left, in either mode, without force", () => {
    ok(
      inOrder(step5, [
        "scratch copy",
        "starts with the job's holder name",
        "`git worktree remove <path>`",
        "in either mode",
      ]),
    );
    ok(step5.includes("the merge-check scratch worktree follows the same rules"));
  });
});

describe("an unattended run through Todo", () => {
  const todoRun = read(".claude/commands/linear/reference/batches/todo-run.md");
  const start = read(".claude/commands/linear/start.md");

  it("is the route /linear:start takes after a batch when unattended", () => {
    ok(start.includes("[Todo run](reference/batches/todo-run.md)"));
    ok(!start.includes("running on through Todo is a later story"));
  });

  it("asks stride for the next batch with every card it has started", () => {
    ok(todoRun.includes("start-choice --project"));
    ok(todoRun.includes("--started <card>"));
    ok(todoRun.includes("as a batch of one"));
  });

  it("holds every question for one message at the end of the run", () => {
    ok(todoRun.includes("No batch's report puts a question to the user"));
    ok(skill.includes("no batch's report puts a question to the user"));
    ok(skill.includes("put no question to the user mid-run"));
  });

  it("fills the free slots each time a card leaves its slot", () => {
    ok(
      inOrder(todoRun, [
        "## A card leaving its slot starts a fill",
        "merges, ends Canceled, fails, is sent back to planning, stops on a question, or is released while held",
        "without waiting for the rest",
        "`parallel-sessions` minus the cards still running",
      ]),
    );
    ok(!todoRun.includes("batch after batch"));
  });

  it("waits for a merged card's lesson result and starts nothing while a merge is in flight", () => {
    ok(
      inOrder(todoRun, [
        "waits for the one-line lesson result",
        "`/linear:finish` step 12",
        "session's exit counts as its card leaving",
        "going to resume",
        "**No fill starts a card while a merge is in flight.**",
        "From the go for a card's `/linear:finish` until its lesson result arrives",
        "the finish stopped without merging",
      ]),
    );
  });

  it("ends only when no card is running and none can start", () => {
    ok(
      inOrder(todoRun, [
        "`blocked` or `empty` while cards still run",
        "wait for the next card to leave its slot",
        "only when no card is running and `start-choice` says `blocked` or `empty`",
      ]),
    );
  });

  it("adds each card to the started list as it starts", () => {
    ok(todoRun.includes("Add each card when it starts"));
    ok(!todoRun.includes("After each batch, add every card in it"));
  });

  it("records a held back card as a blocked by link and a decisions line", () => {
    ok(
      inOrder(todoRun, [
        "## Holding a card back",
        "issue block <card> --by <blocker>",
        "decisions.md",
        "`progress.md` that opens with its `Run:` line",
        "the first fill uses that folder",
        "ask `start-choice` again",
        "ends Canceled",
        "**Waiting**",
      ]),
    );
  });

  it("names the failed cards and each lesson in the final report", () => {
    ok(
      inOrder(todoRun, [
        "**Done:**",
        "**Failed:**",
        "**Waiting:**",
        "**Lessons:**",
        "**Questions:**",
      ]),
    );
  });
});

describe("an unattended run through a named epic", () => {
  const epicIteration = read(
    ".claude/commands/linear/reference/batches/work-through-an-epic.md",
  );
  const start = read(".claude/commands/linear/start.md");
  const batchOnMain = epicIteration.slice(
    epicIteration.indexOf("## Batch on `main`"),
    epicIteration.indexOf("## E1."),
  );

  it("asks stride again as each card leaves its slot, with the epic and every card run", () => {
    ok(!batchOnMain.includes("After each batch's report, the run asks again"));
    ok(batchOnMain.includes("Each time a card leaves its slot"));
    ok(batchOnMain.includes('--epic "<epic-identifier>"'));
    ok(batchOnMain.includes("--started <card>"));
    ok(batchOnMain.includes("[Todo run](todo-run.md)"));
  });

  it("runs a lone card as a batch of one so the run goes on", () => {
    ok(batchOnMain.includes("as a batch of one"));
    ok(
      !batchOnMain.includes(
        "even for a `single` card: when that card's pull request is merged, the run ends",
      ),
    );
  });

  it("stops after one batch only in interactive mode", () => {
    ok(batchOnMain.includes("Interactive mode"));
    ok(!batchOnMain.includes("Then stop: one batch, in both modes"));
  });

  it("reports each of the epic's cards as done, failed or waiting", () => {
    ok(inOrder(batchOnMain, ["**Done:**", "**Failed:**", "**Waiting:**"]));
  });

  it("lists a failed card once, and ends on blocked or empty with that report", () => {
    ok(batchOnMain.includes("that isn't listed as failed"));
    ok(batchOnMain.includes("it opens the final report below"));
  });

  it("is described by /linear:start as running on until the epic is done", () => {
    ok(start.includes("until none of its cards can start"));
  });
});

describe("the decisions the captain settles", () => {
  const chain = read(
    ".claude/skills/parallel-sessions/reference/chain-of-command.md",
  );
  const todoRun = read(".claude/commands/linear/reference/batches/todo-run.md");
  const epicIteration = read(
    ".claude/commands/linear/reference/batches/work-through-an-epic.md",
  );
  const step5 = skill.slice(
    skill.indexOf("### 5. Watch and check"),
    skill.indexOf("### 6. Report"),
  );
  const step6 = skill.slice(
    skill.indexOf("### 6. Report"),
    skill.indexOf("## While a batch of stride cards runs"),
  );

  it("are reported by the rule beside the escalation rule", () => {
    ok(
      inOrder(chain, [
        "## The escalation rule",
        "The captain records the decisions it settles and lists them in the run's final report; it doesn't send them to the user as they happen.",
        "## The ranks",
      ]),
    );
  });

  it("are written to the batch's folder as they are settled", () => {
    ok(
      inOrder(step5, [
        "work/runs/<batch>/decisions.md",
        "the card",
        "the question and the answer",
      ]),
    );
  });

  it("are listed in a batch's report, with how to overrule one", () => {
    ok(inOrder(step6, ["decisions.md", "overrule"]));
  });

  it("wait for the final report of a run through Todo, before its questions", () => {
    ok(step6.includes("lists no decisions"));
    ok(
      inOrder(todoRun, [
        "**Lessons:**",
        "**Decisions:**",
        "every batch",
        "**Questions:**",
      ]),
    );
    ok(epicIteration.includes("lessons, decisions and questions follow"));
  });
});

describe("the coordinator of a batch of stride cards while it runs", () => {
  const rule = skill.slice(
    skill.indexOf("## While a batch of stride cards runs"),
    skill.indexOf("## The slot store"),
  );

  it("sends a change to the project's files to a new session", () => {
    ok(rule.length > 0);
    ok(rule.includes("changes no file in the project and makes no commit"));
    ok(rule.includes("a new Claude session opened in the same project"));
    ok(rule.includes("the user's request word for word"));
  });

  it("holds from the batch's go to the batch's report, and in a run to the final report", () => {
    ok(
      inOrder(rule, [
        'the batch\'s "go" until the batch\'s report',
        "until the run's final report",
        "between one fill and the next",
      ]),
    );
  });

  it("still carries out requests about the run itself", () => {
    ok(rule.includes("a status question"));
    ok(rule.includes("an answer to a card's question"));
    ok(rule.includes("`/linear:plan-work`"));
    ok(rule.includes("stopping the run"));
    ok(rule.includes("review feedback"));
    ok(rule.includes("`work/`"));
  });

  it("turns down the usual app changes, including growing the Vision", () => {
    ok(rule.includes("make the button smaller"));
    ok(rule.includes("`/commit`"));
    ok(rule.includes("`/vision-evolve`"));
  });

  it("takes any request again after the final report of an interactive run", () => {
    ok(rule.includes("takes any request again"));
  });
});
