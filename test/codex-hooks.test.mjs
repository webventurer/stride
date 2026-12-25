import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { describe, it } from "node:test";
import { renderCodexHooks } from "../install/agents/codex/hooks.mjs";

function hooksFile() {
  return JSON.parse(renderCodexHooks());
}

describe("renderCodexHooks", () => {
  it("registers both hooks under the events Codex names", () => {
    deepStrictEqual(Object.keys(hooksFile().hooks).sort(), [
      "PreToolUse",
      "UserPromptSubmit",
    ]);
  });

  it("matches Bash for the commit block and nothing else", () => {
    const [group] = hooksFile().hooks.PreToolUse;

    strictEqual(group.matcher, "^Bash$");
    strictEqual(group.hooks[0].type, "command");
    ok(group.hooks[0].command.endsWith("block_bare_git_commit.sh"));
  });

  it("points at the scripts by a path relative to the repo root", () => {
    for (const group of Object.values(hooksFile().hooks).flat()) {
      for (const hook of group.hooks) {
        ok(
          hook.command.startsWith(".claude/hooks/"),
          `expected a repo-relative command, got ${hook.command}`,
        );
      }
    }
  });

  it("leaves UserPromptSubmit unmatched so it runs on every prompt", () => {
    const [group] = hooksFile().hooks.UserPromptSubmit;

    strictEqual(group.matcher, undefined);
  });
});
