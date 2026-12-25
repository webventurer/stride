import { deepStrictEqual, ok } from "node:assert";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const linear = ".claude/commands/linear";
const reviews = `${linear}/reference/reviews`;
const page = "comment-or-send-back.md";

function read(path) {
  return readFileSync(join(strideRoot, path), "utf8");
}

function section(text, from, to) {
  return text.slice(text.indexOf(from), text.indexOf(to));
}

function inOrder(text, markers) {
  let at = -1;
  return markers.every((marker) => {
    at = text.indexOf(marker, at + 1);
    return at !== -1;
  });
}

function instructionFiles() {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", ".claude/commands", ".claude/skills"],
    { cwd: strideRoot, encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => path.endsWith(".md"));
}

const rule = () => read(`${linear}/reference/cards/${page}`);
const start = read(`${linear}/start.md`);
const plan = read(`${linear}/plan-work.md`);
const endCheck = read(`${reviews}/card-end-check.md`);
const carry = read(`${linear}/reference/cards/carry-lessons.md`);
const coordinator = read(".claude/skills/parallel-sessions/SKILL.md");
const brief = read(".claude/skills/parallel-sessions/BRIEF.md");
const revision = section(plan, "## Revise a card already on the board", "## Steps");

describe("who writes a card's text", () => {
  it("is /linear:plan-work and no other command, skill or page", () => {
    const writesText = /issue update .*--(description|title)|issue revise /;
    const writers = instructionFiles().filter((path) =>
      read(path).split("\n").some((line) => writesText.test(line)),
    );

    deepStrictEqual(writers, [`${linear}/plan-work.md`]);
  });

  it("is never a step told to reword a card", () => {
    const tellsToReword =
      /\breword(s|ed)? (the card|both halves|only the lines|the lines|the cards)|card is reworded|Todo cards reworded/i;
    const allowed = [`${linear}/plan-work.md`, `${linear}/reference/cards/rewrite-old-card.md`];
    const offenders = instructionFiles()
      .filter((path) => !allowed.includes(path))
      .flatMap((path) =>
        read(path)
          .split("\n")
          .filter((line) => tellsToReword.test(line))
          .map((line) => `${path}: ${line.slice(0, 100)}`),
      );

    deepStrictEqual(offenders, []);
  });
});

describe("comment or send back", () => {
  it("says which findings are a comment and which send the card back", () => {
    ok(rule().includes("every promise still asks what it asked"));
    ok(rule().includes("can't be kept, or has to be added, dropped or changed"));
    ok(rule().includes("A comment never drops or loosens a promise"));
  });

  it("sends a card back with its text unchanged, one comment and nothing merged", () => {
    ok(
      inOrder(rule(), [
        "## Sending a card back",
        "**Sent back to planning**",
        "four labelled parts in order",
        "/linear:plan-work WB-123",
        "--state Backlog",
        "Nothing merges for that card",
      ]),
    );
    ok(rule().includes("in both modes"));
    ok(rule().includes("never by the step that asked"));
  });

  it("tells a clarifying comment from stride's own records", () => {
    for (const heading of [
      "**Clarifies this card**",
      "**Card checked**",
      "**Late check notes**",
      "**Vision trace**",
      "**Sent back to planning**",
      "**Lesson question from",
      "**Card revised**",
    ]) {
      ok(rule().includes(heading), heading);
    }
  });

  for (const [name, text] of [
    ["the start check", section(start, "### 3. Check the card", "### 4. Load project context")],
    ["the builder", section(start, "### 8. Plan, then implement", "### 9. Validate")],
    ["the end check", section(endCheck, "## When the card is the problem", "## 3. Record the result")],
    ["a carried lesson", carry],
    ["the coordinator", section(coordinator, "## While a batch of stride cards runs", "## The slot store")],
    ["an edge case of your decision", read(`${linear}/reference/shared-rules/asking-the-user.md`)],
  ]) {
    it(`is what ${name} follows`, () => {
      ok(text.includes(page), name);
    });
  }
});

describe("clarifying comments", () => {
  for (const name of [
    "card-start-check-reviewer-instructions.md",
    "card-end-check-reviewer-instructions.md",
    "simplification-reviewer-instructions.md",
  ]) {
    it(`are read with each promise by ${name}'s reviewer`, () => {
      const text = read(`${reviews}/${name}`);

      ok(text.includes("clarifying comments"));
      ok(text.includes(page));
    });
  }

  it("reach the simplification reviewer as a file", () => {
    const step10 = section(start, "### 10. Simplification review", "### 11. Card check");

    ok(step10.includes("comment save <issue-id> --to /tmp/<identifier>/comments.md"));
    ok(step10.includes("its comments from `/tmp/<identifier>/comments.md`"));
  });

  it("reach the start-check reviewers as a file", () => {
    const step3 = section(start, "### 3. Check the card", "### 4. Load project context");

    ok(step3.includes("comment save <issue-id> --to /tmp/<identifier>/comments.md"));
    ok(step3.includes("its comments from `/tmp/<identifier>/comments.md`"));
  });

  it("are read with each promise by the builder", () => {
    const step8 = section(start, "### 8. Plan, then implement", "### 9. Validate");

    ok(/Read each promise together with the comments that\s+\[clarify the card\]/.test(step8));
  });

  it("are never raised again or asked for in the card's text", () => {
    const text = read(`${reviews}/card-start-check-reviewer-instructions.md`);

    ok(text.includes("Don't raise a point a comment already settles"));
  });

  it("are in the fingerprint the merge relies on, so a late one is checked", () => {
    const fingerprints = endCheck
      .split("\n")
      .filter((line) => line.includes("| git hash-object"));

    ok(fingerprints.length > 0);
    ok(fingerprints.every((line) => line.includes("issue wording <issue-id>")));
    ok(endCheck.includes("a new clarifying comment always means run the check"));
  });
});

describe("a carried lesson", () => {
  it("is a comment, or sends back a Todo card it breaks", () => {
    ok(carry.includes("never changes a card's title or description"));
    ok(carry.includes("moves only a card in Todo that a lesson breaks"));
    ok(!carry.includes("Post the question as a comment on it, headed"));
  });

  it("sends back the card being built when it adds, drops or changes a promise", () => {
    const lesson = section(start, "### 17. Create PR", "### 18.")
      .split("\n")
      .find((line) => line.includes("**Lesson from** comment"));

    ok(lesson.includes("can't be kept, or has to be added, dropped or changed"), lesson);
  });

  it("leaves a card in Backlog or Backburner where it is, naming the command", () => {
    const line = carry
      .split("\n")
      .find((text) => text.startsWith("| Backlog or Backburner"));

    ok(line.includes("/linear:plan-work WB-123"), line);
    ok(line.includes("stays where it is"), line);
  });
});

describe("a card sent back in a batch", () => {
  it("ends its job, and the run carries on and lists it", () => {
    ok(brief.includes("**Your card is sent back to planning:**"));
    for (const path of ["todo-run.md", "work-through-an-epic.md"]) {
      ok(read(`${linear}/reference/batches/${path}`).includes("**Sent back:**"), path);
    }
  });

  it("gets one comment, from its job or else from the coordinator", () => {
    ok(coordinator.includes("post the comment and move the card yourself only if the job didn't"));
  });

  it("carries on from its branch and pull request after the revision", () => {
    ok(start.includes("git switch <branch>"));
    ok(section(start, "### 16.", "### 17.").includes("## Card check"));
    ok(coordinator.includes("whose branch already exists"));
  });
});

describe("revising a card with /linear:plan-work", () => {
  it("takes a card in Backlog, Backburner or Todo of this project, read again at the save", () => {
    ok(revision.includes("Backlog, Backburner or Todo"));
    ok(
      inOrder(revision, [
        "issue can-revise WB-123",
        "changes nothing",
        "issue revise WB-123",
      ]),
    );
    ok(revision.includes("from that project's repo"));
  });

  it("gives the drafter and the three reviewers the card's comments", () => {
    ok(revision.includes("comment save WB-123"));
    ok(revision.includes("keeping every promise"));
    ok(
      read(`${reviews}/card-start-check-reviewer-instructions.md`).includes(
        "**A revision of a card on the board**",
      ),
    );
  });

  it("skips the checks meant for new work", () => {
    const skipped = revision
      .split("\n")
      .find((line) => line.includes("skips the checks meant for new work"));

    ok(skipped.includes("duplicate"), skipped);
    ok(skipped.includes("move the needle"), skipped);
    ok(skipped.includes("quick-sized"), skipped);
  });

  it("tells the drafter to skip them too, since the drafter runs step 8", () => {
    const prompt = revision
      .split("\n")
      .find((line) => line.includes("Add this to the drafter's prompt"));

    ok(prompt.includes("Skip step 8's moves-the-needle and quick-sized checks"), prompt);
  });

  it("asks again when a late comment changes what the card does", () => {
    ok(
      inOrder(revision, [
        "**Read the comments again just before saving.**",
        "go back to item 5",
        "issue revise WB-123",
      ]),
    );
  });

  it("keeps a comment that arrives while the revision is being saved", () => {
    ok(
      inOrder(revision, [
        "issue revise WB-123",
        "comment create WB-123",
        "the revision never read",
        "issue record-check WB-123",
      ]),
    );
  });

  it("waits for a yes when the card would do something different, unattended too", () => {
    ok(revision.includes("wait for a yes, in unattended mode too"));
    ok(revision.includes("only its layout or wording"));
  });

  it("leaves a new check record and one comment on what changed", () => {
    ok(inOrder(revision, ["**Card revised**", "issue record-check WB-123"]));
  });
});

describe("a card in the old layout", () => {
  it("stops /linear:start before the move to Doing, with the command to run", () => {
    ok(
      inOrder(start, [
        "issue rewrite-template <issue-id>",
        "/linear:plan-work <issue-id>",
        "--state Doing",
      ]),
    );
    ok(start.includes("Leave its text and its column alone"));
    ok(start.includes("already in Doing or In Review carries on in its old layout"));
  });

  it("is moved to the new layout only by a revision", () => {
    ok(revision.includes("reference/cards/rewrite-old-card.md"));
    ok(!section(start, "### 3. Check the card", "### 4. Load").includes("rewrite-old-card.md"));
  });

  it("can be revised when it names no Vision outcome", () => {
    const missingLines = read(`${reviews}/card-start-check-reviewer-instructions.md`)
      .split("\n")
      .find((line) => line.startsWith("- **A reader's half in the old layout.**"));

    ok(missingLines.includes("names no Vision outcome"), missingLines);
    ok(missingLines.includes("rewrite-old-card.md"), missingLines);
  });

  it("is left out of a run with its reason", () => {
    for (const path of [
      `${linear}/reference/batches/todo-run.md`,
      `${linear}/reference/batches/work-through-an-epic.md`,
      `${linear}/next-steps.md`,
    ]) {
      ok(read(path).includes("old layout"), path);
    }
  });
});
