import { deepStrictEqual, ok } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(path) {
  return readFileSync(join(strideRoot, path), "utf8");
}

describe("config defaults", () => {
  it("has check report and offer to write a missing default", () => {
    const check = read(".claude/commands/linear/check.md");

    ok(check.includes("backfill-focus"));
    ok(check.includes("backfill-unattended"));
    ok(check.includes("backfill-parallel-sessions"));
    ok(check.includes("Add them now? (y/n)"));
    ok(check.includes("Unattended mode writes the missing defaults"));
  });

  it("keeps setup the author and check the repairer", () => {
    const setup = read(".claude/commands/linear/setup.md");

    ok(setup.includes("single place config defaults are *authored*"));
    ok(setup.includes("may repair a config that predates a field"));
    ok(setup.includes("backfill-parallel-sessions"));
  });

  it("writes parallel-sessions into every new .stride.json", () => {
    const page = read(".claude/commands/linear/reference/project/pin-project.md");

    ok(page.includes('"parallel-sessions": 3'));
  });

  it("sends every command that pins a repo to the one page", () => {
    for (const path of [
      ".claude/commands/linear/plan-work.md",
      ".claude/commands/linear/next-steps.md",
      ".claude/commands/linear/update-vision.md",
      ".claude/commands/linear/reference/project/create-project.md",
    ]) {
      ok(read(path).includes("pin-project.md)"), path);
    }
  });

  it("names the repair offer in the unattended contract", () => {
    const policy = read(".claude/commands/linear/reference/shared-rules/unattended.md");

    ok(policy.includes("`/linear:check` reports the field"));
  });

  it("reports a default missing only when its key is absent", () => {
    const check = read(".claude/commands/linear/check.md");
    const filter = check.match(/^jq -r '(\["focus".*)' \.stride\.json$/m)[1];
    const missingIn = (config) => {
      const file = join(mkdtempSync(join(tmpdir(), "stride-check-")), ".stride.json");
      writeFileSync(file, JSON.stringify(config));
      return execFileSync("jq", ["-r", filter, file], { encoding: "utf8" })
        .split("\n")
        .filter(Boolean);
    };

    deepStrictEqual(
      missingIn({ focus: "outcome", unattended: false, "parallel-sessions": 3 }),
      [],
    );
    deepStrictEqual(
      missingIn({ focus: "outcome", unattended: false, "parallel-sessions": null }),
      [],
    );
    deepStrictEqual(missingIn({ focus: "outcome", "parallel-sessions": 3 }), ["unattended"]);
    deepStrictEqual(missingIn({ project: "X" }), ["focus", "unattended", "parallel-sessions"]);
  });
});
