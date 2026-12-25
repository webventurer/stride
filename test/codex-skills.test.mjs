import { deepStrictEqual, match, strictEqual, throws } from "node:assert";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, beforeEach, describe, it } from "node:test";
import {
  COMMANDS_ROOT,
  renderCodexSkills,
} from "../install/agents/codex/skills.mjs";

const fixtureRoot = join("/tmp", `stride-codex-skills-${process.pid}`);

const COMMANDS = {
  "start.md": `---
description: Implement a Linear issue and open a PR.
---

# Start work on a Linear issue
`,
  "finish.md": `---
description: Merge the PR and close the Linear issue.
---

# Finish issue
`,
  "reference/workflow.md": "# Linear workflow\n",
  "recovery/backfill-focus-field.md": "# Backfill focus\n",
  "linear_statuses.json": "{}\n",
};

function seed(files) {
  rmSync(fixtureRoot, { recursive: true, force: true });
  for (const [path, content] of Object.entries(files)) {
    const full = join(fixtureRoot, COMMANDS_ROOT, "linear", path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
}

function skillBody(name) {
  return renderCodexSkills(fixtureRoot).find((skill) => skill.name === name)
    .content;
}

beforeEach(() => seed(COMMANDS));
after(() => rmSync(fixtureRoot, { recursive: true, force: true }));

describe("renderCodexSkills", () => {
  it("emits one skill per top-level command, skipping subdirectories", () => {
    const names = renderCodexSkills(fixtureRoot).map((skill) => skill.name);

    deepStrictEqual(names, ["linear-finish", "linear-start"]);
  });

  it("carries the name and the source description as frontmatter", () => {
    match(
      skillBody("linear-start"),
      /^---\nname: linear-start\ndescription: Implement a Linear issue and open a PR\.\n---\n/,
    );
  });

  it("points at the canonical command file rather than copying its body", () => {
    const body = skillBody("linear-start");

    match(body, /\.claude\/commands\/linear\/start\.md/);
    strictEqual(body.includes("# Start work on a Linear issue"), false);
  });

  it("throws when a command has no frontmatter description", () => {
    seed({ ...COMMANDS, "quick.md": "# Quick\n" });

    throws(() => renderCodexSkills(fixtureRoot), /quick\.md/);
  });
});
