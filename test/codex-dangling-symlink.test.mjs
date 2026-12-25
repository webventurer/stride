import { ok, strictEqual } from "node:assert";
import { execSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtureRoot = join("/tmp", `stride-codex-dangling-${process.pid}`);
const skill = join(fixtureRoot, ".codex/skills/vision");

describe("installing for Codex over a dead skill symlink", () => {
  after(() => rmSync(fixtureRoot, { recursive: true, force: true }));

  it("replaces the dead link with the real skill files", () => {
    rmSync(fixtureRoot, { recursive: true, force: true });
    mkdirSync(dirname(skill), { recursive: true });
    symlinkSync("/nowhere/that/exists", skill);

    execSync(`node ${join(strideRoot, "bin/install.mjs")} --agent codex`, {
      cwd: fixtureRoot,
      input: "n\n",
      stdio: ["pipe", "pipe", "pipe"],
    });

    ok(!lstatSync(skill).isSymbolicLink());
    strictEqual(
      readFileSync(join(skill, "SKILL.md"), "utf8"),
      readFileSync(
        join(strideRoot, ".claude/skills/vision/SKILL.md"),
        "utf8",
      ).replaceAll("](../../commands/", "](../../../.claude/commands/"),
    );
  });
});
