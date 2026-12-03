import { deepStrictEqual, ok } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const scripts = JSON.parse(readFileSync(join(strideRoot, "package.json"), "utf8")).scripts;
const speed = JSON.parse(readFileSync(join(strideRoot, "test/test-speed.json"), "utf8"));

describe("stride's own test speed", () => {
  it("keeps the limit and the slow files in one speed file", () => {
    deepStrictEqual(speed.budget_seconds, { mac: 30, github: 60 });
    ok(speed.slow_files.length > 0, "no slow files listed");
    for (const file of speed.slow_files) {
      ok(existsSync(join(strideRoot, file)), `${file} is listed but missing`);
    }
  });

  it("carries the limit over both suites in `pnpm test`", () => {
    const test = scripts.test;
    ok(test.includes("fast_tests.py run --speed-file test/test-speed.json"));
    ok(test.includes("test:node:files"), "node suite missing");
    ok(test.includes("test:py"), "python suite missing");
  });

  it("runs every test, slow ones included, in `pnpm test:all`", () => {
    const all = scripts["test:all"];
    ok(all.includes("FAST_TESTS_ALL=1 pnpm -s test:node"));
    ok(all.includes("FAST_TESTS_ALL=1 pnpm -s test:py"));
  });

  it("runs the Python suite side by side", () => {
    ok(scripts["test:py"].includes("--with pytest-xdist"));
    ok(scripts["test:py"].includes("-n auto"));
  });
});
