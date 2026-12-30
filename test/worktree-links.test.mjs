import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const linkScript = join(
  dirname(fileURLToPath(import.meta.url)),
  "../.claude/tools/link_stride_install.sh",
);

const removeScript = join(dirname(linkScript), "remove_card_worktree.sh");

const strideSection = [
  "# >>> stride (auto-managed, do not edit) >>>",
  ".claude/commands/linear/",
  ".claude/stride/docs/concepts/",
  ".claude/tools/",
  ".codex/skills/",
  "# <<< stride <<<",
].join("\n");

function git(cwd, ...args) {
  return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
}

function writeFile(root, path, text = "x") {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

function makeRepo(root, gitignore) {
  mkdirSync(root);
  git(root, "init", "-q", "-b", "main");
  writeFile(root, ".gitignore", gitignore);
  writeFile(root, "README.md");
  git(root, "add", ".");
  git(root, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init");
}

function runLinking(mainRepo, worktree) {
  return execFileSync(linkScript, [mainRepo, worktree], { encoding: "utf8" });
}

describe("worktree linking step", () => {
  let base;
  let mainRepo;
  let worktree;

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), "stride-worktree-"));
    mainRepo = join(base, "app");
    worktree = join(base, "app-wb-1");
  });

  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
  });

  it("links every stride path, the settings file and the venv", () => {
    makeRepo(mainRepo, `.venv/\n.claude/settings.local.json\n${strideSection}\n`);
    for (const path of [
      ".claude/commands/linear/start.md",
      ".claude/stride/docs/concepts/a.md",
      ".claude/tools/linear_cli.py",
      ".codex/skills/commit/SKILL.md",
      ".claude/settings.local.json",
      ".venv/bin/python",
    ]) {
      writeFile(mainRepo, path);
    }
    git(mainRepo, "worktree", "add", "-q", worktree, "-b", "wb-1");

    const output = runLinking(mainRepo, worktree);

    for (const path of [
      ".claude/commands/linear",
      ".claude/stride/docs/concepts",
      ".claude/tools",
      ".codex/skills",
      ".claude/settings.local.json",
      ".venv",
    ]) {
      ok(lstatSync(join(worktree, path)).isSymbolicLink(), path);
      strictEqual(readlinkSync(join(worktree, path)), join(mainRepo, path));
    }
    strictEqual(git(worktree, "status", "--porcelain"), "");
    strictEqual(output.trim().split("\n").length, 1);
  });

  it("links into a worktree inside .claude/worktrees", () => {
    makeRepo(mainRepo, `.claude/worktrees/\n${strideSection}\n`);
    writeFile(mainRepo, ".claude/tools/linear_cli.py");
    const inside = join(mainRepo, ".claude/worktrees/wb-1");
    git(mainRepo, "worktree", "add", "-q", inside, "-b", "wb-1");

    runLinking(mainRepo, inside);

    strictEqual(
      readlinkSync(join(inside, ".claude/tools")),
      join(mainRepo, ".claude/tools"),
    );
    strictEqual(git(inside, "status", "--porcelain"), "");
  });

  it("never links .claude/worktrees back into a worktree", () => {
    const section = strideSection.replace(
      ".claude/tools/",
      ".claude/tools/\n.claude/worktrees/",
    );
    makeRepo(mainRepo, `${section}\n`);
    writeFile(mainRepo, ".claude/tools/linear_cli.py");
    const inside = join(mainRepo, ".claude/worktrees/wb-1");
    git(mainRepo, "worktree", "add", "-q", inside, "-b", "wb-1");

    runLinking(mainRepo, inside);

    ok(!existsSync(join(inside, ".claude/worktrees")));
    ok(lstatSync(join(inside, ".claude/tools")).isSymbolicLink());
  });

  it("leaves a path the branch tracks alone", () => {
    makeRepo(mainRepo, `${strideSection}\n`);
    writeFile(mainRepo, ".claude/tools/linear_cli.py", "tracked");
    git(mainRepo, "add", "-f", ".claude/tools/linear_cli.py");
    git(mainRepo, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "tools");
    git(mainRepo, "worktree", "add", "-q", worktree, "-b", "wb-1");

    runLinking(mainRepo, worktree);

    ok(!lstatSync(join(worktree, ".claude/tools")).isSymbolicLink());
    strictEqual(git(worktree, "status", "--porcelain"), "");
  });

  it("prints nothing when there is nothing to link", () => {
    makeRepo(mainRepo, "node_modules/\n");
    git(mainRepo, "worktree", "add", "-q", worktree, "-b", "wb-1");

    const output = runLinking(mainRepo, worktree);

    deepStrictEqual(output, "");
  });

  describe("paths the repo names in .stride.json", () => {
    function nameInSettings(names) {
      writeFile(mainRepo, ".stride.json", JSON.stringify({ "worktree-links": names }));
    }

    function addWorktree() {
      git(mainRepo, "worktree", "add", "-q", worktree, "-b", "wb-1");
    }

    function runLinkingCapturing() {
      return spawnSync(linkScript, [mainRepo, worktree], { encoding: "utf8" });
    }

    it("links a named folder so a commit hook that reads it passes", () => {
      makeRepo(mainRepo, ".semgrep/\n.stride.json\n");
      writeFile(mainRepo, ".semgrep/rules.yml");
      nameInSettings([".semgrep/"]);
      writeFile(mainRepo, ".git/hooks/pre-commit", "#!/bin/sh\ntest -f .semgrep/rules.yml\n");
      chmodSync(join(mainRepo, ".git/hooks/pre-commit"), 0o755);
      addWorktree();

      runLinking(mainRepo, worktree);

      strictEqual(readlinkSync(join(worktree, ".semgrep")), join(mainRepo, ".semgrep"));
      strictEqual(git(worktree, "status", "--porcelain"), "");
      writeFile(worktree, "change.txt");
      git(worktree, "add", "change.txt");
      git(worktree, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "change");
    });

    it("reports a named path the main checkout lacks and links the rest", () => {
      makeRepo(mainRepo, ".semgrep/\n.venv/\n.stride.json\n");
      writeFile(mainRepo, ".venv/bin/python");
      nameInSettings([".semgrep/"]);
      addWorktree();

      const result = runLinkingCapturing();

      strictEqual(result.status, 0);
      ok(result.stdout.includes("Not linked, missing from the main checkout: .semgrep"));
      ok(lstatSync(join(worktree, ".venv")).isSymbolicLink());
      ok(!existsSync(join(worktree, ".semgrep")));
    });

    it("refuses a name with a space, a wildcard, a leading slash or a .. and links nothing for it", () => {
      makeRepo(mainRepo, ".semgrep/\n.stride.json\n");
      writeFile(mainRepo, ".semgrep/rules.yml");
      writeFile(mainRepo, "has space");
      writeFile(mainRepo, ".sem*");
      const refused = ["has space", ".sem*", "/etc", "../outside", "a/../.semgrep"];
      nameInSettings([...refused, ".semgrep"]);
      addWorktree();

      const result = runLinkingCapturing();

      strictEqual(result.status, 0);
      for (const name of refused) {
        ok(result.stderr.includes(`Refused worktree-links name: ${name}`), name);
      }
      deepStrictEqual(
        readdirSync(worktree).filter((entry) => entry !== ".git").sort(),
        [".gitignore", ".semgrep", "README.md"],
      );
    });

    it("sets up exactly as today when .stride.json names nothing", () => {
      makeRepo(mainRepo, ".stride.json\n");
      writeFile(mainRepo, ".stride.json", JSON.stringify({ project: "App" }));
      addWorktree();

      const result = runLinkingCapturing();

      strictEqual(result.status, 0);
      strictEqual(result.stdout, "");
      strictEqual(result.stderr, "");
    });

    it("ignores a list that isn't text, says so, and exits zero", () => {
      makeRepo(mainRepo, ".stride.json\n");
      nameInSettings([1, { a: 2 }]);
      addWorktree();

      const result = runLinkingCapturing();

      strictEqual(result.status, 0);
      ok(result.stderr.includes('.stride.json "worktree-links" must be a list of paths'));
    });
  });

  describe("links the project borrows from another repo", () => {
    const ignored = [
      ".claude/skills/foo",
      ".claude/skills/odd*",
      ".claude/hooks/after/*",
      ".claude/worktrees/",
      ".claude/cache/",
      "/.codex",
      ".agents/skills/",
      ".semgrep",
      ".env",
      "borrowed-*",
      "",
    ].join("\n");
    let lender;
    let home;

    beforeEach(() => {
      lender = join(base, "lender");
      home = join(base, "home");
      writeFile(lender, "skills/foo/SKILL.md", "borrowed skill");
      writeFile(lender, "hooks/baz.sh", "#!/bin/sh\ncat .semgrep/rules.yml\n");
      chmodSync(join(lender, "hooks/baz.sh"), 0o755);
      writeFile(lender, "rules/rules.yml", "borrowed rules");
      writeFile(home, ".claude/skills/own/SKILL.md");
      makeRepo(mainRepo, ignored);
      writeFile(mainRepo, ".claude/skills/bar/SKILL.md", "own skill");
      git(mainRepo, "add", ".");
      commit(mainRepo);
    });

    function commit(root) {
      git(
        root,
        "-c",
        "user.email=t@t",
        "-c",
        "user.name=t",
        "commit",
        "-qm",
        "x",
      );
    }

    function linkInMain(path, target) {
      mkdirSync(dirname(join(mainRepo, path)), { recursive: true });
      symlinkSync(target, join(mainRepo, path));
    }

    function borrow(path, target) {
      linkInMain(path, join(lender, target));
    }

    function addWorktree() {
      git(mainRepo, "worktree", "add", "-q", worktree, "-b", "wb-1");
    }

    function setUp(place = worktree) {
      return spawnSync("/bin/bash", [linkScript, mainRepo, place], {
        encoding: "utf8",
        env: { ...process.env, HOME: home },
      });
    }

    function isThere(path) {
      return (
        lstatSync(join(worktree, path), { throwIfNoEntry: false }) !== undefined
      );
    }

    function assertCarried(paths) {
      const result = setUp();

      strictEqual(result.stderr, "");
      strictEqual(result.status, 0);
      for (const path of paths) {
        strictEqual(
          realpathSync(join(worktree, path)),
          realpathSync(join(mainRepo, path)),
          path,
        );
      }
      strictEqual(git(worktree, "status", "--porcelain"), "");
      strictEqual(result.stdout, `Borrowed links made: ${paths.length}\n`);
    }

    function assertNotCarried(path) {
      borrow(".claude/hooks/after/baz.sh", "hooks/baz.sh");

      assertCarried([".claude/hooks/after/baz.sh"]);

      ok(!isThere(path), path);
    }

    function contents(root) {
      return readdirSync(root, { recursive: true })
        .filter((path) => path !== ".git" && !path.startsWith(".git/"))
        .sort()
        .map((path) => {
          const found = lstatSync(join(root, path));
          if (found.isSymbolicLink())
            return [path, readlinkSync(join(root, path))];
          return [
            path,
            found.isFile() && readFileSync(join(root, path), "utf8"),
          ];
        });
    }

    it("links a borrowed skill beside the tracked ones", () => {
      borrow(".claude/skills/foo", "skills/foo");
      borrow(".agents/skills/foo", "skills/foo");
      addWorktree();

      assertCarried([".claude/skills/foo", ".agents/skills/foo"]);

      ok(!lstatSync(join(worktree, ".claude/skills")).isSymbolicLink());
      strictEqual(
        readFileSync(join(worktree, ".claude/skills/bar/SKILL.md"), "utf8"),
        "own skill",
      );
    });

    it("links relative links, and links that reach outside through another link", () => {
      writeFile(
        mainRepo,
        ".gitignore",
        `${ignored}.codex/skills/\n`.replace("/.codex\n", ""),
      );
      git(mainRepo, "add", ".");
      commit(mainRepo);
      linkInMain(".claude/skills/foo", "../../../lender/skills/foo");
      linkInMain(".codex/skills/foo", "../../.claude/skills/foo");
      linkInMain(".codex/skills/bar", "../../.claude/skills/bar");
      addWorktree();

      assertCarried([".claude/skills/foo", ".codex/skills/foo"]);

      ok(!isThere(".codex/skills/bar"));
    });

    it("runs a borrowed hook that reads a borrowed top-level folder", () => {
      borrow(".claude/hooks/after/baz.sh", "hooks/baz.sh");
      borrow(".semgrep", "rules");
      addWorktree();

      assertCarried([".claude/hooks/after/baz.sh", ".semgrep"]);

      strictEqual(
        execFileSync("./.claude/hooks/after/baz.sh", {
          cwd: worktree,
          encoding: "utf8",
        }),
        "borrowed rules",
      );
    });

    it("links and hides names with a space, a wildcard or a backslash", () => {
      const names = [
        "odd name",
        "odd*",
        "odd?",
        "odd[a]",
        "odd\\b",
        "odd end ",
      ];
      const paths = names.map((name) => `.claude/skills/${name}`);
      for (const path of paths) borrow(path, "skills/foo");
      addWorktree();
      writeFile(worktree, ".gitignore", "");
      git(worktree, "add", ".gitignore");
      commit(worktree);

      assertCarried(paths);
    });

    it("keeps hidden only the names it linked", () => {
      borrow(".claude/skills/odd*", "skills/foo");
      addWorktree();
      writeFile(worktree, ".gitignore", "");
      git(worktree, "add", ".gitignore");
      commit(worktree);
      assertCarried([".claude/skills/odd*"]);

      writeFile(worktree, ".claude/skills/odder/SKILL.md");

      strictEqual(
        git(worktree, "status", "--porcelain").trim(),
        "?? .claude/skills/odder/",
      );
    });

    it("carries the contents of a .codex folder that is itself borrowed", () => {
      writeFile(lender, "codex/prompts/a.md");
      symlinkSync(join(lender, "skills"), join(lender, "codex/skills"));
      symlinkSync(join(home, ".claude/skills"), join(lender, "codex/own"));
      borrow(".codex", "codex");
      addWorktree();

      assertCarried([".codex/prompts", ".codex/skills"]);

      ok(!isThere(".codex/own"));
    });

    it("carries a borrowed .claude folder without its worktrees", () => {
      git(mainRepo, "rm", "-rq", ".claude");
      writeFile(mainRepo, ".gitignore", `/.claude\n${strideSection}\n`);
      git(mainRepo, "add", ".gitignore");
      commit(mainRepo);
      writeFile(lender, "claude/skills/foo/SKILL.md");
      writeFile(lender, "claude/tools/linear_cli.py");
      writeFile(lender, "claude/worktrees/other/README.md");
      borrow(".claude", "claude");
      addWorktree();

      assertCarried([".claude/skills", ".claude/tools"]);

      ok(!isThere(".claude/worktrees"));
    });

    it("leaves a borrowed link inside a folder stride links whole to that folder", () => {
      writeFile(mainRepo, ".gitignore", `${strideSection}\n`);
      git(mainRepo, "add", ".gitignore");
      commit(mainRepo);
      borrow(".codex/skills/foo", "skills/foo");
      addWorktree();

      const result = setUp();

      strictEqual(result.stdout.trim().split("\n").length, 1);
      ok(!result.stdout.includes("Borrowed"));
      strictEqual(
        readlinkSync(join(worktree, ".codex/skills")),
        join(mainRepo, ".codex/skills"),
      );
      strictEqual(git(worktree, "status", "--porcelain"), "");
    });

    it("links a borrowed folder whole when stride lists a file inside it", () => {
      git(mainRepo, "rm", "-rq", ".claude");
      writeFile(
        mainRepo,
        ".gitignore",
        `/.claude/hooks\n${strideSection.replace(".claude/tools/", ".claude/hooks/baz.sh")}\n`,
      );
      git(mainRepo, "add", ".gitignore");
      commit(mainRepo);
      writeFile(lender, "hooks/other.sh");
      borrow(".claude/hooks", "hooks");
      addWorktree();

      assertCarried([".claude/hooks"]);

      ok(isThere(".claude/hooks/other.sh"));
    });

    it("leaves a borrowed link named in worktree-links to that setting", () => {
      writeFile(mainRepo, ".git/info/exclude", ".stride.json\n");
      writeFile(
        mainRepo,
        ".stride.json",
        JSON.stringify({ "worktree-links": [".semgrep"] }),
      );
      borrow(".semgrep", "rules");
      addWorktree();

      strictEqual(
        setUp().stdout,
        `Linked from ${mainRepo} into the worktree: .semgrep\n`,
      );
    });

    it("links a named path behind a tracked link that stays in the worktree", () => {
      writeFile(mainRepo, ".gitignore", ".stride.json\nsettings/local.yml\n");
      writeFile(mainRepo, "settings/shared.yml");
      symlinkSync("settings", join(mainRepo, "config"));
      git(mainRepo, "add", ".");
      commit(mainRepo);
      writeFile(mainRepo, "settings/local.yml", "local");
      writeFile(
        mainRepo,
        ".stride.json",
        JSON.stringify({ "worktree-links": ["config/local.yml"] }),
      );
      addWorktree();

      strictEqual(
        setUp().stdout,
        `Linked from ${mainRepo} into the worktree: config/local.yml\n`,
      );

      strictEqual(
        readFileSync(join(worktree, "settings/local.yml"), "utf8"),
        "local",
      );
    });

    it("leaves out a borrowed link anywhere else in the project", () => {
      borrow("docs/borrowed-rules", "rules");
      addWorktree();

      assertNotCarried("docs/borrowed-rules");
    });

    it("leaves out a top-level link to a file", () => {
      writeFile(lender, "keys", "made-up");
      borrow(".env", "keys");
      addWorktree();

      assertNotCarried(".env");
    });

    it("leaves out a top-level link to the root of another repo", () => {
      git(lender, "init", "-q");
      borrow("borrowed-repo", ".");
      addWorktree();

      assertNotCarried("borrowed-repo");
    });

    it("leaves out a top-level link to a folder holding a .env file", () => {
      writeFile(lender, "service/.env", "made-up");
      borrow("borrowed-service", "service");
      addWorktree();

      assertNotCarried("borrowed-service");
    });

    it("leaves out a link that ends inside ~/.claude", () => {
      linkInMain(".claude/skills/foo", join(home, ".claude/skills/own"));
      addWorktree();

      assertNotCarried(".claude/skills/foo");
    });

    it("leaves out an ignored file that isn't a link", () => {
      writeFile(mainRepo, ".claude/cache/a.lock");
      addWorktree();

      assertNotCarried(".claude/cache");
    });

    it("leaves out a link that leads nowhere", () => {
      borrow(".claude/skills/foo", "skills/gone");
      addWorktree();

      assertNotCarried(".claude/skills/foo");
    });

    it("leaves out a link git doesn't ignore", () => {
      borrow(".claude/skills/seen", "skills/foo");
      addWorktree();

      assertNotCarried(".claude/skills/seen");
    });

    it("carries nothing from another card's worktree", () => {
      const other = join(mainRepo, ".claude/worktrees/wb-2");
      git(mainRepo, "worktree", "add", "-q", other, "-b", "wb-2");
      mkdirSync(join(other, ".claude/skills"), { recursive: true });
      symlinkSync(
        join(lender, "skills/foo"),
        join(other, ".claude/skills/foo"),
      );
      borrow(".claude/worktrees/loose", "skills/foo");
      addWorktree();

      assertNotCarried(".claude/worktrees");
    });

    it("leaves a path the branch tracks alone", () => {
      borrow(".claude/skills/foo", "skills/foo");
      borrow(".semgrep", "rules");
      addWorktree();
      writeFile(worktree, ".claude/skills/foo/SKILL.md", "the branch's own");
      git(worktree, "add", "-f", ".claude/skills/foo/SKILL.md");
      commit(worktree);

      assertCarried([".semgrep"]);

      strictEqual(
        readFileSync(join(worktree, ".claude/skills/foo/SKILL.md"), "utf8"),
        "the branch's own",
      );
    });

    it("never writes through a link the branch tracks", () => {
      borrow(".claude/hooks/after/baz.sh", "hooks/baz.sh");
      addWorktree();
      mkdirSync(join(worktree, ".claude/hooks"), { recursive: true });
      symlinkSync(join(lender, "rules"), join(worktree, ".claude/hooks/after"));
      const before = contents(lender);

      const result = setUp();

      strictEqual(result.status, 0);
      strictEqual(result.stdout, "");
      deepStrictEqual(contents(lender), before);
    });

    it("changes nothing on a second run", () => {
      borrow(".claude/skills/foo", "skills/foo");
      borrow(".semgrep", "rules");
      addWorktree();
      assertCarried([".claude/skills/foo", ".semgrep"]);
      const exclude = join(mainRepo, ".git/info/exclude");
      const before = [contents(worktree), readFileSync(exclude, "utf8")];

      const result = setUp();

      strictEqual(result.stdout, "");
      deepStrictEqual(
        [contents(worktree), readFileSync(exclude, "utf8")],
        before,
      );
    });

    it("leaves the lender and the main checkout as they were, worktree removal included", () => {
      borrow(".claude/skills/foo", "skills/foo");
      borrow(".claude/hooks/after/baz.sh", "hooks/baz.sh");
      borrow(".semgrep", "rules");
      addWorktree();
      const before = [contents(lender), contents(mainRepo)];

      assertCarried([
        ".claude/skills/foo",
        ".claude/hooks/after/baz.sh",
        ".semgrep",
      ]);
      deepStrictEqual([contents(lender), contents(mainRepo)], before);

      execFileSync(removeScript, [mainRepo, "wb-1"]);
      ok(!existsSync(worktree));
      deepStrictEqual([contents(lender), contents(mainRepo)], before);
    });
  });
});
