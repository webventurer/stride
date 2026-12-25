import { ok } from "node:assert";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const linear = ".claude/commands/linear";

describe("a card's Vision change", () => {
  it("has a place on story, bug and epic cards", () => {
    for (const [name, after] of [
      ["story", "### What we won't do"],
      ["bug", "### What we won't do"],
      ["epic", "### What we won't touch"],
    ]) {
      const template = read(`${linear}/reference/cards/templates/${name}.md`);
      const boundary = template.indexOf(after);

      ok(boundary !== -1, name);
      ok(template.indexOf("### Vision change", boundary) !== -1, name);
    }
  });

  it("lets the start check accept the line the card adds", () => {
    const check = read(
      `${linear}/reference/reviews/card-start-check-reviewer-instructions.md`,
    )
      .split("## The reader's half")[1]
      .split("\n## ")[0];

    ok(check.includes("as you are told to read it"));
    ok(check.includes("the card's own `### Vision change` section"));
    ok(check.includes("already on `main` word for word"));
    ok(check.includes("`stale` stop"));
    ok(check.includes("25 words or fewer"));
  });

  it("belongs to the card's branch", () => {
    const scope = read(`${linear}/reference/git/branch-scope.md`);

    ok(scope.includes("the card's own `### Vision change`"));
  });

  it("is added by the builder's first commit", () => {
    const start = read(`${linear}/start.md`);

    ok(start.includes("which this card adds"));
    ok(start.includes("the builder's first commit"));
    ok(start.includes("at the end of the Success criteria list"));
    ok(start.includes("removing them"));
  });

  it("is carried by planning, not written", () => {
    const plan = read(`${linear}/plan-work.md`);
    const skill = read(".claude/skills/vision-evolve/SKILL.md");

    ok(plan.includes("**The Vision change,**"));
    ok(skill.includes("worded but not written"));
  });

  it("is described the same way on every docs page", () => {
    for (const path of [
      "docs/skills/vision-evolve.md",
      "docs/patterns/vision-evolves-with-the-work.md",
      "docs/skills/linear.md",
      "README.md",
    ]) {
      ok(read(path).includes("worded but not written"), path);
    }
  });

  it("is added by the branch, as the README says", () => {
    ok(read("README.md").includes("the card's branch adds it"));
  });

  it("reaches Linear when the card merges", () => {
    const finish = read(`${linear}/finish.md`);

    ok(finish.includes("If `VISION.md` **is** in the file list, run"));
  });

  it("counts for a criterion with no progress yet", () => {
    const rule = read(`${linear}/reference/shared-rules/rank-by-vision.md`);

    ok(rule.includes("`### Vision change`"));
    ok(rule.includes("a criterion with no progress yet"));
    ok(rule.includes("before saying a card traces to nothing"));
  });
});

function read(path) {
  return readFileSync(join(strideRoot, path), "utf8");
}
