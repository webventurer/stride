import { deepStrictEqual } from "node:assert";
import { readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const reference = join(
  dirname(fileURLToPath(import.meta.url)),
  "../.claude/commands/linear/reference",
);

const LAYOUT = {
  "": ["workflow"],
  batches: ["todo-run", "work-through-an-epic"],
  cards: [
    "card-language",
    "carry-lessons",
    "comment-or-send-back",
    "epic-planning",
    "rewrite-old-card",
  ],
  "cards/templates": ["bug", "epic", "story"],
  git: [
    "branch-scope",
    "clean-start",
    "merge-after-local-checks",
    "pr-vs-direct-commit",
    "worktree",
  ],
  project: [
    "connect-to-linear",
    "create-project",
    "pin-project",
    "project-doc-paths",
    "stride-json-settings",
    "workspaces-and-teams",
  ],
  reviews: [
    "card-end-check",
    "card-end-check-reviewer-instructions",
    "card-start-check-reviewer-instructions",
    "cross-model-feedback",
    "late-round-stop-rule",
    "open-diff-in-diffity",
    "simplification-reviewer-instructions",
    "why-card-start-reads-what-changed",
  ],
  "shared-rules": [
    "asking-the-user",
    "how-stride-talks-to-linear",
    "moves-the-needle",
    "output-focus",
    "rank-by-vision",
    "unattended",
  ],
};

describe("the Linear reference folder", () => {
  it("holds each page once, in its topic folder", () => {
    const found = readdirSync(reference, {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile() && entry.name !== ".DS_Store")
      .map((entry) => relative(reference, join(entry.parentPath, entry.name)));
    const expected = Object.entries(LAYOUT).flatMap(([folder, pages]) =>
      pages.map((page) => join(folder, `${page}.md`)),
    );

    deepStrictEqual(found.sort(), expected.sort());
  });
});
