import { match, strictEqual } from "node:assert";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const strideRoot = join(__dirname, "..");
const fixtureRoot = join("/tmp", `stride-answers-${process.pid}`);
const settingsPath = join(fixtureRoot, ".claude/settings.local.json");

describe("install answers on stdin", () => {
  after(() => rmSync(fixtureRoot, { recursive: true, force: true }));

  it("reads every piped answer, not only the first", () => {
    rmSync(fixtureRoot, { recursive: true, force: true });
    mkdirSync(dirname(settingsPath), { recursive: true });
    writeFileSync(settingsPath, "{}\n");

    execSync(`node ${join(strideRoot, "bin/install.mjs")}`, {
      cwd: fixtureRoot,
      input: "y\ny\n", // gitignore y, settings merge y
      stdio: ["pipe", "pipe", "pipe"],
    });

    match(readFileSync(settingsPath, "utf8"), /block_bare_git_commit/);
    strictEqual(
      readFileSync(join(fixtureRoot, ".gitignore"), "utf8").includes(
        ".claude/tools/",
      ),
      true,
    );
  });
});
