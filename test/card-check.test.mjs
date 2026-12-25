import { ok } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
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

describe("card check", () => {
  it("runs in /linear:start after the simplification review and before the PR", () => {
    const start = read(".claude/commands/linear/start.md");

    ok(
      inOrder(start, [
        "### 10. Simplification review",
        "### 11. Card check",
        "reference/reviews/card-end-check.md",
        "### 17. Create PR",
        "## Card check",
      ]),
    );
  });

  it("runs in /linear:finish after every branch-changing step and before the merge", () => {
    const finish = read(".claude/commands/linear/finish.md");

    ok(
      finish.includes(
        "Never merge a branch whose own change has no passing card check against the card's current wording",
      ),
    );
    ok(
      inOrder(finish, [
        "### 6. Check every commit belongs",
        "### 7. Confirm Vision outcome",
        "### 8. Check the change against its card",
        "reference/reviews/card-end-check.md",
        "### 9. Merge",
      ]),
    );
  });

  it("gives every promise one of four verdicts from a cold reviewer", () => {
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-end-check-reviewer-instructions.md",
    );

    for (const verdict of [
      "`kept`",
      "`kept-unproven`",
      "`broken`",
      "`unclear`",
    ]) {
      ok(brief.includes(verdict), verdict);
    }
    ok(brief.includes("never from the author's reasoning"));
    ok(
      brief.includes("An empty file means the card makes no checkable promise"),
    );
    ok(brief.includes("Do not suggest new wording for the card"));
  });

  it("never rewrites the card without the user's sign-off", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );

    ok(check.includes("Never edit the card to make a verdict pass"));
    ok(
      check.includes(
        "No card changes silently, in unattended mode too: a change to what the card does waits for the user's yes",
      ),
    );
    ok(check.includes("that the user signed off"));
    ok(check.includes("reference/reviews/card-end-check-reviewer-instructions.md"));
  });

  it("fixes the card itself when the fix leaves behaviour as it is on main", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );

    ok(check.includes("Today means `main` before this card"));
    ok(
      check.includes(
        "that it leaves behaviour as it is on `main` and keeps every ask",
      ),
    );
    ok(
      check.includes(
        "A fix that changes what the card is for, its purpose or scope, still stops for the user",
      ),
    );
  });

  it("judges only what the finished change can show", () => {
    const template = read(
      ".claude/commands/linear/reference/cards/templates/story.md",
    );
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-end-check-reviewer-instructions.md",
    );
    const start = read(".claude/commands/linear/start.md");

    ok(!template.includes("Write tests first"));
    ok(template.includes('goes under "Live\ncheck" instead'));
    ok(template.includes('belongs under "Live check" too'));
    ok(
      brief.includes('"Assumptions to confirm" and "Live check" give context'),
    );
    ok(start.includes("Write the failing tests first"));
  });

  it("runs three Sonnet reviewers, each through its own lens, and keeps the worst verdict", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-end-check-reviewer-instructions.md",
    );
    const lenses = ["Promise by promise", "Try to break it", "Prove it"];

    for (const lens of lenses) {
      ok(check.includes(`"${lens}"`), lens);
      ok(brief.includes(`### ${lens}`), lens);
    }
    ok(check.includes("Your lens is <"));
    ok(brief.includes("Every lens keeps the read-only rule"));
    ok(brief.includes("only from the sections [Find the promises]"));
    ok(check.includes("Spawn three fresh sub-agents at once"));
    ok(check.includes("model `sonnet`"));
    ok(check.includes("each with its own output path"));
    ok(
      check.includes(
        "Each promise takes the worst verdict any reviewer gave it, in this order: `unclear`, `broken`, `kept-unproven`, `kept`",
      ),
    );
    ok(check.includes("An unclear verdict or an empty file from any reviewer"));
    ok(check.includes("| <the card's words> | Not acted on |"));
    ok(
      check.includes(
        "It is current on the same tree as `git rev-parse HEAD^{tree}`, the same card and every verdict Kept, Fixed, Not acted on or Note",
      ),
    );
  });

  it("records what each check cost and found, so the checks can be judged on real cards", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );
    const start = read(".claude/commands/linear/start.md");

    ok(
      check.includes(
        "Check cost: start <s> s (slowest of three), <n> stops, <n> notes · end <s> s (slowest of three), <n> findings: <n> fixed, <n> not acted on",
      ),
    );
    ok(start.includes("Note how long the check took"));
  });

  it("checks once and leaves a second look at fixes to the user", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-end-check-reviewer-instructions.md",
    );

    ok(check.includes("The check runs once"));
    ok(check.includes("do not run the reviewers again"));
    ok(check.includes("The pull request records each fix next to its verdict"));
    ok(!check.includes("try to disprove that"));
    ok(!brief.includes("disprove a pass"));
  });

  it("re-checks before merge when the branch content or the card changed", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );

    ok(check.includes("Checked change: `<base>..<tree>`"));
    ok(check.includes("Checked card:"));
    ok(check.includes("Note it straight after committing the check's fixes"));
    ok(
      check.includes(
        "$(git merge-base origin/main HEAD)..$(git rev-parse HEAD^{tree})",
      ),
    );
    ok(
      check.includes(
        "`no fresh check: the card's own change is as checked`, same card, every verdict Kept, Fixed, Not acted on or Note",
      ),
    );
    ok(
      check.includes(
        "Any other line from the script, or a different card, every verdict Kept, Fixed, Not acted on or Note",
      ),
    );
    ok(
      check.includes(
        "A record that holds `Checked tree:` instead of `Checked change:`",
      ),
    );
    ok(
      check.includes("No `## Card check` section, or any other verdict"),
    );
  });

  it("merges a behaviour-neutral late change without a fresh check, and records it", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );
    const finish = read(".claude/commands/linear/finish.md");
    const principle =
      "favour-speed-of-implementation-over-exhaustive-testing.md";
    const anchor =
      "reference/reviews/card-end-check.md#a-behaviour-neutral-change-needs-no-fresh-check";
    const step8 = finish.slice(
      finish.indexOf("### 8. Check the change against its card"),
      finish.indexOf("### 9. Merge"),
    );
    const rule = finish
      .split("\n")
      .find((line) => line.startsWith("- Never merge a branch"));

    ok(rule.includes(anchor));
    ok(rule.includes(principle));
    ok(step8.includes(anchor));
    ok(
      step8.includes(
        "When every recorded verdict passes in that way and all that changed since the check is [behaviour-neutral]",
      ),
    );
    ok(
      inOrder(check, [
        "linear_cli.py comment save",
        "git hash-object -w --stdin",
        "## A behaviour-neutral change needs no fresh check",
        ".claude/tools/late_change.sh <checked-change> <promised-path>",
        "git cat-file -p <checked-card>",
        "push the late commits",
        "Not checked again:",
        "Leave `Checked change:` (or `Checked tree:`) and `Checked card:` as they are",
      ]),
    );
    ok(read(`.claude/stride/docs/principles/${principle}`).includes(
      "`/linear:finish` asks for no new end card check",
    ));
  });

  it("hands the end reviewers the card's comments as proof for a promise that says its proof is posted on the card", () => {
    const check = read(
      ".claude/commands/linear/reference/reviews/card-end-check.md",
    );
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-end-check-reviewer-instructions.md",
    );
    const convention = read(
      "docs/conventions/check-the-card-at-the-start-and-the-end.md",
    );

    ok(
      inOrder(check, [
        "linear_cli.py issue get <issue-id>",
        "/tmp/<identifier>/card.md",
        "linear_cli.py comment save <issue-id> --to /tmp/<identifier>/comments.md",
        "comments from `/tmp/<identifier>/comments.md`",
      ]),
    );
    ok(brief.includes("says its proof is posted on the card"));
    ok(brief.includes("comments file you were given"));
    ok(
      brief.includes(
        "A promise that says no such thing is judged only from the change",
      ),
    );
    ok(
      brief.includes(
        "A comment the stride flow posted, such as a reworded card or the start check's notes, proves no promise",
      ),
    );
    ok(convention.includes("seeing only the card, its comments and the change"));
    ok(!brief.includes("from the card, the diff"));
    ok(!brief.includes("judge the card, the diff"));
    ok(!brief.includes("holding only the card, the diff"));
    ok(!brief.includes("the card's words and the change"));
    ok(!brief.includes("only the card and the change"));
  });

  it("raises a missing proof only when a failure could go unseen without it", () => {
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-end-check-reviewer-instructions.md",
    );
    const convention = read(
      "docs/conventions/check-the-card-at-the-start-and-the-end.md",
    );

    ok(
      brief.includes(
        "A `kept-unproven` verdict without a named failure is not a finding",
      ),
    );
    ok(brief.includes("no unseen failure could be named"));
    ok(brief.includes("name the failure that would go unseen"));
    ok(brief.includes("This one needs no named failure"));
    ok(convention.includes("could name no failure that would go unseen"));
    ok(!convention.includes("a kept promise was really tested"));
  });

  it("explains both ends of the check in the conventions", () => {
    const page = "check-the-card-at-the-start-and-the-end.md";
    const convention = read(`docs/conventions/${page}`);

    ok(read("docs/conventions/index.md").includes(`(${page})`));
    ok(
      inOrder(convention, [
        "### At the start",
        "### At the end",
        "### Never quietly rewrite the card",
      ]),
    );
    for (const finding of [
      "Uncheckable",
      "Contradictory",
      "Missing",
      "Stale",
      "Mechanism",
    ]) {
      ok(convention.includes(`| **${finding}** |`), finding);
    }
    ok(convention.includes("| Finding | Meaning | A stop when |"));
    ok(convention.includes("before 6 October 2026"));
  });
});

describe("a late round", () => {
  const check = read(
    ".claude/commands/linear/reference/reviews/card-end-check.md",
  );
  const anchor = "card-end-check.md#only-a-broken-main-promise-stops-a-late-round";
  const section = check.slice(
    check.indexOf("## Only a broken main promise stops a late round"),
    check.indexOf("## 1. Run the reviewers"),
  );

  it("is a check run again once the branch holds work, never a first check", () => {
    ok(section.includes("run again"));
    ok(section.includes("git log origin/main..<card-branch> --oneline"));
    ok(
      section.includes(
        "A first start check and a first end check are never late",
      ),
    );
    ok(section.includes('A card with no "The change:" line'));
  });

  it("writes the stop rule before the reviewers start and keeps it in the record", () => {
    ok(
      inOrder(section, [
        "Before the reviewers start",
        "`Stop rule: <sentence>`",
        '"The change:" line',
        "/tmp/<identifier>/stop-rule.txt",
        "isn't changed once the findings are read",
      ]),
    );
    ok(check.includes("Stop rule: <sentence, in a late round only>"));
  });

  it("stops only for the stop rule and the findings that always stop", () => {
    for (const phrase of [
      "`unclear`, `uncheckable` or `contradictory`",
      "outside the repo",
      "`done` finding from all three reviewers",
      "decision recorded in a comment that the card doesn't carry",
      "empty verdicts file",
    ]) {
      ok(section.includes(phrase), phrase);
    }
  });

  it("notes everything else, changing nothing and starting no new round", () => {
    ok(section.includes("Neither the card nor the code changes for a note"));
    ok(section.includes("A note starts no round"));
    ok(section.includes("**Late check notes**"));
    ok(check.includes("| <the card's words> | Note |"));
    ok(
      check.includes(
        "recorded as Not acted on with its reason, or, in a late round, as a Note",
      ),
    );
  });

  it("is applied by /linear:start step 3 to a resumed start check", () => {
    const start = read(".claude/commands/linear/start.md");
    const step3 = start.slice(
      start.indexOf("### 3. Check the card"),
      start.indexOf("### 4. Load project context"),
    );

    ok(step3.includes(anchor));
    ok(step3.includes("stop-rule.txt"));
    ok(step3.includes("`Stop rule:`"));
    ok(step3.includes("Every other stop is a note"));
  });

  it("reads the card's branch, not whatever is checked out", () => {
    const start = read(".claude/commands/linear/start.md");
    const step3 = start.slice(
      start.indexOf("### 3. Check the card"),
      start.indexOf("### 4. Load project context"),
    );

    ok(step3.includes("git log origin/main..<card-branch> --oneline"));
    ok(!step3.includes("origin/main..HEAD"));
    ok(!check.includes("origin/main..HEAD"));
  });

  it("keeps the stop rule in the record of a card found already done", () => {
    const start = read(".claude/commands/linear/start.md");
    const done = start
      .split("\n")
      .find((line) => line.startsWith("5. **Already done**"));

    ok(done.includes("leaving out `--findings` outside a late round"));
  });

  it("is applied by /linear:finish to its fresh check, and Note rows pass", () => {
    const finish = read(".claude/commands/linear/finish.md");
    const step8 = finish.slice(
      finish.indexOf("### 8. Check the change against its card"),
      finish.indexOf("### 9. Merge"),
    );

    ok(step8.includes(anchor));
    ok(step8.includes("stop rule"));
    ok(
      step8.includes(
        "every recorded verdict is Kept, Fixed, Not acted on or Note",
      ),
    );
    ok(step8.includes("starts no new round"));
  });

  it("tells the start reviewers the notes are stride's own record", () => {
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md",
    );

    ok(brief.includes(anchor));
    ok(brief.includes("stop rule"));
    ok(brief.includes("becomes a note"));
    ok(brief.includes("a notes comment, which starts `**Late check notes**`"));
  });
});

describe("carrying a merged card's lesson to Todo", () => {
  it("runs in /linear:finish after Done and before the milestone check", () => {
    const finish = read(".claude/commands/linear/finish.md");

    ok(
      inOrder(finish, [
        "### 11. Update Linear → done",
        "### 12. Carry the lessons to the cards still to come",
        "reference/cards/carry-lessons.md",
        "### 13. Check milestone completion",
      ]),
    );
  });

  it("rewords with old and new lines, asks on purpose, and says when there's nothing", () => {
    const brief = read(".claude/commands/linear/reference/cards/carry-lessons.md");
    const unattended = read(".claude/commands/linear/reference/shared-rules/unattended.md");

    ok(brief.includes("Old line:"));
    ok(brief.includes("New line:"));
    ok(brief.includes("no lesson for cards to come"));
    ok(
      brief.includes(
        "A run through Todo leaves only that card out of its later batches",
      ),
    );
    ok(unattended.includes("A lesson question open on a card started by name"));
    ok(unattended.includes("A run through Todo doesn't stop for it"));
    ok(
      brief.includes(
        "A card started by name stops there, before the next card starts",
      ),
    );
    ok(brief.includes("a card with no check record is read from the pull request alone"));
    ok(brief.includes("whose verdict is Fixed, Not acted on or Note, as one rule"));
    ok(brief.includes('cards-to-come <issue-id> --project "<project>"'));
    ok(
      brief.includes(
        "never adds or removes a card, or moves one between columns",
      ),
    );
  });

  it("keeps a card with an open lesson question from being built", () => {
    const start = read(".claude/commands/linear/start.md");
    const brief = read(".claude/commands/linear/reference/cards/carry-lessons.md");
    const focus = read(".claude/commands/linear/reference/shared-rules/output-focus.md");

    ok(brief.includes("**Lesson question from <merged card>**"));
    ok(
      start.includes(
        "no later comment starts `Answer:`, stop before anything else",
      ),
    );
    ok(
      start.includes(
        "Other comments posted after the question, including stride's own, don't answer it",
      ),
    );
    ok(focus.includes("Lessons: <cards commented on"));
  });
});

describe("card start check", () => {
  it("runs three Sonnet reviewers at once, one per lens, in /linear:start step 3", () => {
    const start = read(".claude/commands/linear/start.md");
    const step3 = start.slice(
      start.indexOf("### 3. Check the card"),
      start.indexOf("### 4. Load project context"),
    );

    ok(step3.includes("three reviewers at once"));
    ok(step3.includes("model `sonnet`"));
    ok(!step3.includes("`opus`"));
    for (const lens of ["Promise by promise", "Try to break it", "Prove it"]) {
      ok(step3.includes(lens), lens);
    }
    ok(step3.includes("as one list"));
    ok(step3.includes("leaves no findings file is run once more"));
    ok(step3.includes("the slowest of the three"));
    ok(step3.includes("git fetch origin main"));
  });

  it("gives the start and end reviewers the same three lens names", () => {
    const startBrief = read(
      ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md",
    );
    const endBrief = read(
      ".claude/commands/linear/reference/reviews/card-end-check-reviewer-instructions.md",
    );

    for (const brief of [startBrief, endBrief]) {
      ok(brief.includes("## Read through your lens"));
      for (const lens of [
        "### Promise by promise",
        "### Try to break it",
        "### Prove it",
      ]) {
        ok(brief.includes(lens), lens);
      }
    }
  });

  it("reads promises from the same definition the end check uses", () => {
    const start = read(
      ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md",
    );

    ok(start.includes("card-end-check-reviewer-instructions.md#find-the-promises"));
    ok(!start.includes('each scenario under "How to test it"'));
  });

  it("runs in /linear:start after the Vision check and before any branch or code", () => {
    const start = read(".claude/commands/linear/start.md");

    ok(
      inOrder(start, [
        "### 2. Vision check",
        "### 3. Check the card",
        "reference/reviews/card-start-check-reviewer-instructions.md",
        "### 6. Resolve the correct branch",
        "### 8. Plan, then implement",
      ]),
    );
  });

  it("starts a card with no findings without a prompt", () => {
    const start = read(".claude/commands/linear/start.md");

    ok(
      start.includes(
        "continue to step 4, Load project context, without a prompt",
      ),
    );
  });

  it("fixes its own findings and asks only about the card's purpose", () => {
    const start = read(".claude/commands/linear/start.md");
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md",
    );

    ok(
      start.includes(
        "**Notes only** — post them as one comment on the card and continue",
      ),
    );
    ok(
      start.includes(
        "**Stops** — fix them yourself before any branch exists, in both modes",
      ),
    );
    ok(start.includes("lists each change"));
    ok(
      start.includes(
        "Ask the user only when a fix would change what the card is for",
      ),
    );
    ok(brief.includes("you report, the orchestrator acts"));
  });

  it("reads what changed since the card's description last changed", () => {
    const start = read(".claude/commands/linear/start.md");
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md",
    );
    const why = read(
      ".claude/commands/linear/reference/reviews/why-card-start-reads-what-changed.md",
    );

    ok(brief.includes("issue description-changed-at <card-id>"));
    ok(brief.includes(".claude/tools/main_changes_since.sh <time>"));
    ok(brief.includes("made since that time"));
    ok(brief.includes("[Why the card start reads what changed](why-card-start-reads-what-changed.md)"));
    ok(
      start.includes(
        "[Why the card start reads what changed](reference/reviews/why-card-start-reads-what-changed.md)",
      ),
    );
    ok(why.includes("A plan is a map, not a contract"));
  });

  it("checks the card once, not again on resuming in a worktree", () => {
    const start = read(".claude/commands/linear/start.md");

    ok(
      start.includes(
        "Skip this step when the current branch is already the card's branch",
      ),
    );
  });

  it("treats an older card's mechanism stop as a note", () => {
    const start = read(".claude/commands/linear/start.md");

    ok(start.includes("created in Linear before 2026-10-06"));
    ok(start.includes("treat a `mechanism` stop as a note"));
  });

  it("judges a promise by the same two tests when a card is written and when work starts", () => {
    for (const path of [
      ".claude/commands/linear/reference/cards/card-language.md",
      ".claude/commands/linear/reference/cards/templates/story.md",
      ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md",
    ]) {
      const text = read(path).replace(/\s+/g, " ");

      ok(text.includes("can answer it yes or no"), path);
      ok(text.includes("the change was made but doesn't work"), path);
    }
  });

  it("reports five kinds of finding, each with a level", () => {
    const brief = read(
      ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md",
    );

    for (const finding of [
      "`uncheckable`",
      "`contradictory`",
      "`missing`",
      "`stale`",
      "`mechanism`",
    ]) {
      ok(brief.includes(finding), finding);
    }
    ok(brief.includes('"level": "stop | note"'));
    ok(brief.includes("A note never stops the run"));
    ok(brief.includes("never from the conversation that planned it"));
    ok(brief.includes("list-by-parent <epic-UUID>"));
    ok(brief.includes("`evidence` and `proposed` are mandatory"));
  });
});

describe("reviewers never change the branch", () => {
  const briefs = ["card-start-check-reviewer-instructions.md", "card-end-check-reviewer-instructions.md", "simplification-reviewer-instructions.md"];

  for (const brief of briefs) {
    it(`forbids ${brief}'s reviewer every command that moves the branch`, () => {
      const text = read(`.claude/commands/linear/reference/reviews/${brief}`);

      ok(
        text.includes("no `git checkout`, `git switch`, `git stash` or `git reset`"),
        brief,
      );
    });
  }

  for (const brief of ["card-start-check-reviewer-instructions.md", "simplification-reviewer-instructions.md"]) {
    it(`points ${brief}'s reviewer at the read-only base version of a file`, () => {
      const text = read(`.claude/commands/linear/reference/reviews/${brief}`);

      ok(
        text.includes("`git show $(git merge-base origin/main HEAD):<file>`"),
        brief,
      );
      ok(text.includes("`git restore`"), brief);
    });
  }
});

describe("reviewer diff base", () => {
  it("reads only what the branch changed since it left main", () => {
    for (const brief of ["card-end-check-reviewer-instructions.md", "simplification-reviewer-instructions.md"]) {
      const text = read(`.claude/commands/linear/reference/reviews/${brief}`);

      ok(text.includes("git diff $(git merge-base origin/main HEAD)"), brief);
      ok(!text.includes("merge-base main"), brief);
    }
  });
});

describe("the start and end reviewers' setting", () => {
  const files = [
    [".claude/commands/linear/start.md", "**Spawn three reviewers at once.**"],
    [".claude/commands/linear/reference/reviews/card-end-check.md", "Spawn three fresh sub-agents at once"],
  ];

  for (const [path, marker] of files) {
    it(`starts the three reviewers as Sonnet at high effort in ${path}`, () => {
      const spawn = read(path)
        .split("\n")
        .find((line) => line.includes(marker));

      ok(spawn.includes("model `sonnet`"), spawn);
      ok(spawn.includes("effort `high`"), spawn);
    });

    it(`links the measurement behind the setting from ${path}`, () => {
      const link = read(path).match(/\]\(([^)]*chain-of-command-config\.md)[^)]*\)/);

      ok(link, "no link to chain-of-command-config.md");
      ok(existsSync(join(strideRoot, dirname(path), link[1])), link[1]);
    });
  }
});

describe("the simplification reviewer's setting", () => {
  const start = read(".claude/commands/linear/start.md");
  const step10 = start.slice(
    start.indexOf("### 10. Simplification review"),
    start.indexOf("### 11. Card check"),
  );

  it("starts the reviewer as Sonnet at high effort, not Opus", () => {
    const spawn = step10
      .split("\n")
      .find((line) => line.includes("**Spawn the reviewer.**"));

    ok(spawn.includes("model `sonnet`"), spawn);
    ok(spawn.includes("effort `high`"), spawn);
    ok(!step10.includes("`opus`"));
  });

  it("links the measurement behind the setting from step 10", () => {
    const link = step10.match(/\]\(([^)#]*chain-of-command-config\.md)[^)]*\)/);

    ok(link, "no link to chain-of-command-config.md in step 10");
    ok(existsSync(join(strideRoot, ".claude/commands/linear", link[1])), link[1]);
  });
});

describe("where reviewers look for files", () => {
  const briefs = ["card-start-check-reviewer-instructions.md", "card-end-check-reviewer-instructions.md", "simplification-reviewer-instructions.md"];

  for (const brief of briefs) {
    it(`keeps the ${brief} reviewer's searches inside the repository`, () => {
      const text = read(`.claude/commands/linear/reference/reviews/${brief}`);

      ok(text.includes("git ls-files --cached --others --exclude-standard"), brief);
      ok(text.includes("git grep --untracked"), brief);
      ok(text.includes("never start a search from `/` or the home folder"), brief);
    });
  }

  it("tells card writers to name a file by its path from the repository root", () => {
    const language = read(".claude/commands/linear/reference/cards/card-language.md");

    ok(language.includes("exact file paths from the repository root"));
  });
});
