import { deepStrictEqual, ok } from "node:assert";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SKILL_NAMES } from "../install/shipped-skills.mjs";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = mkdtempSync(join(tmpdir(), "fast-tests-"));

after(() => rmSync(scratch, { recursive: true, force: true }));

describe("the exclude list for vitest and jest", () => {
  const modulePath = join(strideRoot, ".claude/skills/fast-tests/templates/speed-exclude.mjs");
  const speedFile = join(scratch, "test-speed.json");
  writeFileSync(speedFile, JSON.stringify({ slow_files: ["src/slow.test.js"] }));

  it("names the slow files in the everyday run", async () => {
    const { slowFiles } = await import(pathToFileURL(modulePath));

    deepStrictEqual(slowFiles(speedFile, {}), ["src/slow.test.js"]);
  });

  it("names none when the full-suite command sets FAST_TESTS_ALL", async () => {
    const { slowFiles } = await import(pathToFileURL(modulePath));

    deepStrictEqual(slowFiles(speedFile, { FAST_TESTS_ALL: "1" }), []);
  });
});

describe("shipping /fast-tests", () => {
  it("lists the skill and ships its templates", () => {
    ok(SKILL_NAMES.includes("fast-tests"));
    for (const file of ["SKILL.md", "templates/conftest.py", "templates/speed-exclude.mjs"]) {
      ok(existsSync(join(strideRoot, ".claude/skills/fast-tests", file)), file);
    }
    ok(existsSync(join(strideRoot, ".claude/tools/fast_tests.py")));
  });

  it("names the script in the installer's footprint line for tools/", () => {
    const installer = readFileSync(join(strideRoot, "bin/install.mjs"), "utf8");

    ok(installer.includes("fast_tests.py"));
  });
});
