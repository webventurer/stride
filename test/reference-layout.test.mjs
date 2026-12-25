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
  batches: ["epic-iteration", "todo-run"],
  cards: ["card-language", "carry-lessons", "epic-flow", "rewrite-old-card"],
  "cards/templates": ["bug", "epic", "story"],
  git: ["branch-scope", "clean-start", "pr-vs-direct-commit", "worktree"],
  project: [
    "create-project",
    "pin-project",
    "project-docs",
    "setup",
    "workspaces-and-teams",
  ],
  reviews: [
    "card-check",
    "card-check-review",
    "card-start-reads-what-changed",
    "card-start-review",
    "cross-model-feedback",
    "diffity-review",
    "simplify-review",
  ],
  "shared-rules": [
    "align-to-vision",
    "asking-the-user",
    "moves-the-needle",
    "output-focus",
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
