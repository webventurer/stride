import { ok } from "node:assert";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(path) {
  return readFileSync(join(strideRoot, path), "utf8");
}

function routeCheck() {
  const plan = read(".claude/commands/linear/plan-work.md");
  const start = plan.indexOf("#### Is it quick-sized?");

  ok(start > plan.indexOf("#### Will it move the needle?"));
  ok(start < plan.indexOf("### 9. Test consideration"));
  return plan.slice(start, plan.indexOf("### 9. Test consideration"));
}

describe("route check", () => {
  it("sits in step 8 after the needle check and links to quick's lists without copying them", () => {
    const check = routeCheck();
    const quick = read(".claude/commands/linear/quick.md");

    ok(check.includes("quick.md#good-candidates-for-the-fast-loop"));
    ok(quick.includes("## Good candidates for the fast loop"));
    for (const copied of ["Design tweaks", "Dead code removal", "Config tweaks"]) {
      ok(!check.includes(copied), copied);
    }
  });

  it("leaves quick's size rules and hand-back to planning as they were", () => {
    const quick = read(".claude/commands/linear/quick.md");

    ok(quick.includes("the diff fits comfortably in one terminal scroll"));
    ok(quick.includes("crosses files in non-trivial ways, touches a public API or shared contract, requires migration, evolves the Vision, or carries any uncertainty about scope or risk"));
    ok(quick.includes("if the diff grows past a one-scroll review, stop and suggest `/linear:plan-work`"));
  });

  it("treats any doubt as card-sized and gives the thin verdict to work that is both", () => {
    const check = routeCheck();

    ok(check.includes("Any doubt counts as card-sized"));
    ok(check.includes("the thin verdict"));
  });

  it("names the interactive, unattended, cross-project and several-cards outcomes", () => {
    const check = routeCheck();

    ok(check.includes("Interactive mode"));
    ok(check.includes("Unattended mode"));
    ok(check.includes("Cross-project mode"));
    ok(check.includes("Several cards in one run"));
    ok(check.includes("run `/linear:quick` from that project's repo"));
    ok(check.includes("file it as a card anyway"));
    ok(check.includes("against the recommendation"));
    ok(check.includes("cancelling the epic parent"));
  });

  it("files no card on a quick recommendation and skips steps 12 and 14 for it", () => {
    const check = routeCheck();

    ok(check.includes("file nothing until the person chooses"));
    ok(check.includes("in the reader's half under \"The problem:\""));
    ok(check.includes("steps 12 and 14 are skipped"));
  });

  it("is an open decision in step 13 and a quick recommendation is in step 7's list", () => {
    const plan = read(".claude/commands/linear/plan-work.md");
    const step13 = plan.slice(plan.indexOf("### 13. Show the draft only when something is open"), plan.indexOf("### 14. Create the issue"));
    const step7 = plan.slice(plan.indexOf("5. **Act on the drafter's notes**"), plan.indexOf("### 8. Check the code"));

    ok(step13.includes("a quick-sized case (step 8)"));
    ok(step13.includes("show the recommendation and its reasons"));
    ok(plan.includes("continue to the quick-sized check below, then step 9"));
    ok(step7.includes("a quick-sized case"));
  });

  it("is in the plan-work entries of the docs page and the workflow reference", () => {
    for (const path of ["docs/skills/linear.md", ".claude/commands/linear/reference/workflow.md"]) {
      const text = read(path);
      const heading = text.search(/### `?\/linear:plan-work`?\n/);
      const entry = text.slice(heading, heading + 3000);

      ok(entry.includes("recommends `/linear:quick` instead of filing"), path);
    }
  });
});
