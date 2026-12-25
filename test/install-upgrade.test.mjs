import { deepStrictEqual, match, ok, strictEqual } from "node:assert";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const RECORD = ".claude/stride/install-record.json";
const WORKFLOW = ".claude/commands/linear/reference/workflow.md";
const MOVED_WORKFLOW = ".claude/commands/linear/reference/team/workflow.md";
const OLD_TOOL = ".claude/tools/openrouter_cli.py";
const NEW_TOOL = ".claude/tools/openrouter.py";
const ADDED_TOOL = ".claude/tools/report.py";
const HOOK = ".claude/hooks/do_commit.sh";
const OWN_COMMAND = ".claude/commands/linear/mine.md";
const DROPPED_SKILL = ".claude/skills/fast-tests";
const FLAT_PAGE = ".claude/commands/linear/reference/card-check.md";
const GROUPED_PAGE =
  ".claude/commands/linear/reference/reviews/card-end-check.md";
const ASKS_ABOUT_FILES = /Remove |Overwrite /;

const tmp = mkdtempSync("/tmp/stride-upgrade-");
const nextStride = join(tmp, "next-stride");

function copyStride(dest) {
  for (const dir of ["bin", "install"]) {
    cpSync(join(strideRoot, dir), join(dest, dir), { recursive: true });
  }
  for (const dir of ["commands", "hooks", "skills", "stride", "tools"]) {
    cpSync(join(strideRoot, ".claude", dir), join(dest, ".claude", dir), {
      recursive: true,
    });
  }
}

function move(root, from, to) {
  mkdirSync(dirname(join(root, to)), { recursive: true });
  renameSync(join(root, from), join(root, to));
}

function dropSkill(root) {
  const list = join(root, "install/shipped-skills.mjs");
  const source = readFileSync(list, "utf8");
  writeFileSync(
    list,
    source.replace(/ {2}\{\n {4}name: "fast-tests",[\s\S]*?\n {2}\},\n/, ""),
  );
  rmSync(join(root, DROPPED_SKILL), { recursive: true });
}

function buildNextStride() {
  copyStride(nextStride);
  move(nextStride, WORKFLOW, MOVED_WORKFLOW);
  move(nextStride, OLD_TOOL, NEW_TOOL);
  dropSkill(nextStride);
  write(nextStride, ADDED_TOOL, "shipped report\n");
  appendFileSync(join(nextStride, HOOK), "# next version\n");
}

function newProject() {
  return mkdtempSync(join(tmp, "project-"));
}

function write(root, rel, content) {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), content);
}

function read(root, rel) {
  return readFileSync(join(root, rel), "utf8");
}

function has(root, rel) {
  return existsSync(join(root, rel));
}

function fingerprint(root, rel) {
  return createHash("sha256")
    .update(readFileSync(join(root, rel)))
    .digest("hex");
}

function recorded(root) {
  return JSON.parse(read(root, RECORD)).files;
}

function filesUnder(root, dir = root) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return filesUnder(root, full);
    return [relative(root, full)];
  });
}

function run(project, answers, { stride = strideRoot, args = [], bin } = {}) {
  const script = join(stride, "bin", bin ?? "install.mjs");
  const child = spawn(process.execPath, [script, ...args], { cwd: project });
  const result = { stdout: "", stderr: "" };
  child.stdout.on("data", (chunk) => {
    result.stdout += chunk;
  });
  child.stderr.on("data", (chunk) => {
    result.stderr += chunk;
  });
  child.stdin.end(answers.map((answer) => `${answer}\n`).join(""));
  return new Promise((resolve) => {
    child.on("close", (status) => resolve({ ...result, status }));
  });
}

async function installed(options) {
  const project = newProject();
  await run(project, ["n"], options);
  return project;
}

function upgrade(project, answers, options) {
  return run(project, answers, { stride: nextStride, ...options });
}

function finished({ stdout }) {
  match(stdout, /Done\. Available skills/);
}

before(buildNextStride);
after(() => rmSync(tmp, { recursive: true, force: true }));

describe("the install record", { concurrency: true }, () => {
  it("lists every file written, each with its fingerprint", async () => {
    const project = await installed({ args: ["--agent", "codex"] });

    const written = filesUnder(project).filter(
      (rel) => rel !== RECORD && rel !== ".claude/settings.local.json",
    );

    deepStrictEqual(Object.keys(recorded(project)).sort(), written.sort());
    for (const rel of written) {
      strictEqual(recorded(project)[rel], fingerprint(project, rel), rel);
    }
  });

  it("is listed in stride's .gitignore section", async () => {
    const project = newProject();

    await run(project, ["y"]);

    match(
      read(project, ".gitignore"),
      /^\.claude\/stride\/install-record\.json$/m,
    );
  });

  it("goes when stride is uninstalled, leaving no stride folder", async () => {
    const project = await installed();
    write(project, ".claude/stride/.DS_Store", "finder\n");

    await run(project, [], { bin: "uninstall.mjs" });

    strictEqual(has(project, ".claude/stride"), false);
  });
});

describe("upgrading an unchanged install", { concurrency: true }, () => {
  it("leaves only new paths and the person's own files, asking nothing", async () => {
    const project = await installed({ args: ["--agent", "codex"] });
    const own = [
      ".claude/hooks/mine.sh",
      ".claude/tools/mine.py",
      ".codex/mine.toml",
    ];
    for (const rel of own) write(project, rel, "mine\n");

    const result = await upgrade(project, ["n", "y"], {
      args: ["--agent", "codex"],
    });

    finished(result);
    strictEqual(result.status, 0);
    ok(!ASKS_ABOUT_FILES.test(result.stdout), result.stdout);
    for (const rel of [WORKFLOW, OLD_TOOL, DROPPED_SKILL]) {
      strictEqual(has(project, rel), false, rel);
    }
    strictEqual(has(project, ".codex/skills/fast-tests"), false);
    for (const rel of [MOVED_WORKFLOW, NEW_TOOL]) ok(has(project, rel), rel);
    for (const rel of own) strictEqual(read(project, rel), "mine\n", rel);
    for (const rel of own) ok(!result.stdout.includes(rel), rel);
    for (const rel of [NEW_TOOL, HOOK]) {
      strictEqual(recorded(project)[rel], fingerprint(project, rel), rel);
    }
    strictEqual(recorded(project)[OLD_TOOL], undefined);
    const again = await upgrade(project, ["n", "y"], {
      args: ["--agent", "codex"],
    });
    ok(!ASKS_ABOUT_FILES.test(again.stdout), again.stdout);
  });

  it("leaves a Codex setup in place without --agent codex", async () => {
    const project = await installed({ args: ["--agent", "codex"] });
    const codexFiles = filesUnder(project, join(project, ".codex"));

    finished(await upgrade(project, ["n", "y"]));

    ok(codexFiles.length > 0);
    deepStrictEqual(filesUnder(project, join(project, ".codex")), codexFiles);
    for (const rel of codexFiles) ok(recorded(project)[rel], rel);
  });
});

describe("upgrading from the flat reference pages", {
  concurrency: true,
}, () => {
  async function flatInstall() {
    const project = await installed();
    write(project, FLAT_PAGE, "flat page\n");
    return project;
  }

  function onlyTheNewPath(project, result) {
    finished(result);
    strictEqual(has(project, FLAT_PAGE), false);
    ok(has(project, GROUPED_PAGE));
  }

  it("leaves only the new path with an install record", async () => {
    const project = await flatInstall();
    const files = {
      ...recorded(project),
      [FLAT_PAGE]: fingerprint(project, FLAT_PAGE),
    };
    write(project, RECORD, JSON.stringify({ files }));

    onlyTheNewPath(project, await run(project, ["n", "y"]));
  });

  it("leaves only the new path with no install record", async () => {
    const project = await flatInstall();
    rmSync(join(project, RECORD));

    const result = await run(project, ["y", "n", "y"]);

    match(result.stdout, /Remove these 1 files\?/);
    onlyTheNewPath(project, result);
  });
});

describe("upgrading over changed files", { concurrency: true }, () => {
  async function changedInstall() {
    const project = await installed();
    write(project, HOOK, "my hook\n");
    write(project, OWN_COMMAND, "my command\n");
    write(project, ".claude/commands/linear/.DS_Store", "finder\n");
    return project;
  }

  it("keeps them on no, finishing every other step", async () => {
    const project = await changedInstall();
    const before = recorded(project)[HOOK];
    write(project, ".claude/settings.local.json", "{}\n");

    const result = await upgrade(project, ["n", "y", "y"]);

    match(result.stdout, /Remove these 2 files\? \[Y\/n\]/);
    ok(!result.stdout.includes(".DS_Store"));
    ok(!result.stdout.includes("Overwrite"), result.stdout);
    finished(result);
    strictEqual(read(project, HOOK), "my hook\n");
    strictEqual(read(project, OWN_COMMAND), "my command\n");
    ok(has(project, MOVED_WORKFLOW));
    match(read(project, ".gitignore"), /\.claude\/tools\//);
    match(read(project, ".claude/settings.local.json"), /block_bare_git/);
    strictEqual(recorded(project)[HOOK], before);
    strictEqual(recorded(project)[OWN_COMMAND], undefined);
    strictEqual(result.status, 1);
    match(result.stderr, /do_commit\.sh/);
    match(result.stdout + result.stderr, /mine\.md/);
  });

  it("lists an added file in stride's docs, but never Python's cache", async () => {
    const project = await installed();
    write(project, ".claude/stride/docs/mine.md", "mine\n");
    write(project, ".claude/skills/commit/__pycache__/x.pyc", "cache\n");

    const result = await upgrade(project, ["n", "n", "y"]);

    match(result.stdout, /Remove these 1 files\?/);
    match(result.stdout, /stride\/docs\/mine\.md/);
  });

  it("finishes a Codex upgrade over a command with no description", async () => {
    const project = await installed({ args: ["--agent", "codex"] });
    write(project, OWN_COMMAND, "my command\n");

    const result = await upgrade(project, ["n", "n", "y"], {
      args: ["--agent", "codex"],
    });

    finished(result);
    strictEqual(result.status, 0);
    ok(recorded(project)[HOOK]);
  });

  it("asks nothing about a Codex file made from a kept command", async () => {
    const project = await installed({ args: ["--agent", "codex"] });
    const command = ".claude/commands/linear/start.md";
    write(
      project,
      command,
      read(project, command).replace(/^description: .*$/m, "description: Mine"),
    );

    const result = await upgrade(project, ["n", "n", "y"], {
      args: ["--agent", "codex"],
    });

    finished(result);
    ok(!result.stdout.includes("Overwrite"), result.stdout);
    match(read(project, ".codex/skills/linear-start/SKILL.md"), /Mine/);
  });

  it("removes them on yes and writes the new versions", async () => {
    const project = await changedInstall();

    const result = await upgrade(project, ["y", "n", "y"]);

    finished(result);
    strictEqual(result.status, 0);
    ok(!result.stdout.includes("Overwrite"), result.stdout);
    strictEqual(read(project, HOOK), read(nextStride, HOOK));
    strictEqual(has(project, OWN_COMMAND), false);
  });

  it("succeeds when no kept file differs from a shipped one", async () => {
    const project = await installed();
    write(project, OWN_COMMAND, "my command\n");

    const result = await upgrade(project, ["n", "n", "y"]);

    finished(result);
    strictEqual(result.status, 0);
    match(result.stdout, /Kept[\s\S]*mine\.md/);
  });

  it("asks before writing over the person's own file", async () => {
    const project = await installed();
    write(project, ADDED_TOOL, "my report\n");

    const result = await upgrade(project, ["n", "n", "y"]);

    match(result.stdout, /Overwrite \.claude\/tools\/report\.py/);
    finished(result);
    strictEqual(read(project, ADDED_TOOL), "my report\n");
    strictEqual(result.status, 1);
    strictEqual(recorded(project)[ADDED_TOOL], undefined);
  });

  it("asks before writing over the person's own Codex hooks", async () => {
    const project = newProject();
    write(project, ".codex/hooks.json", "{}\n");

    const result = await run(project, ["n", "n"], {
      args: ["--agent", "codex"],
    });

    match(result.stdout, /Overwrite \.codex\/hooks\.json/);
    strictEqual(read(project, ".codex/hooks.json"), "{}\n");
    strictEqual(result.status, 1);
  });
});

describe("upgrading around symlinks", { concurrency: true }, () => {
  async function linkedSkill() {
    const project = await installed();
    const skill = join(project, ".claude/skills/commit");
    const target = join(project, "elsewhere/commit");
    move(project, ".claude/skills/commit", "elsewhere/commit");
    write(target, "mine.md", "mine\n");
    symlinkSync(target, skill);
    return { project, skill, target };
  }

  for (const [answer, stillLinked] of [
    ["y", false],
    ["n", true],
  ]) {
    it(`keeps a linked skill's files on ${answer}`, async () => {
      const { project, skill, target } = await linkedSkill();
      const linked = filesUnder(target);

      const result = await upgrade(project, [answer, "n", "y"]);

      finished(result);
      match(result.stdout, /Overwrite .*commit \(symlinked/);
      strictEqual(lstatSync(skill).isSymbolicLink(), stillLinked);
      deepStrictEqual(filesUnder(target), linked);
    });
  }

  it("leaves recorded files under a linked parent folder as they are", async () => {
    const project = await installed();
    move(project, ".claude/commands", "elsewhere/commands");
    symlinkSync(
      join(project, "elsewhere/commands"),
      join(project, ".claude/commands"),
    );

    const changed = ".claude/commands/linear/start.md";
    const linked = read(project, changed);
    const stride = join(tmp, "changed-command-stride");
    copyStride(stride);
    appendFileSync(join(stride, changed), "next version\n");
    move(stride, WORKFLOW, MOVED_WORKFLOW);

    const result = await run(project, ["n", "y"], { stride });

    finished(result);
    strictEqual(result.status, 0);
    ok(!ASKS_ABOUT_FILES.test(result.stdout), result.stdout);
    match(result.stdout, /symlink[\s\S]*start\.md/);
    strictEqual(read(project, changed), linked);
    ok(has(project, WORKFLOW));
    ok(recorded(project)[WORKFLOW]);
  });
});

describe("a record that can't be trusted", { concurrency: true }, () => {
  it("removes nothing outside the folders stride copies", async () => {
    const project = await installed();
    const outside = join(tmp, "outside.txt");
    const fromProject = relative(project, outside);
    writeFileSync(outside, "outside\n");
    write(project, "app.mjs", "app\n");
    write(project, ".claude/settings.local.json", '{ "mine": true }\n');
    const honest = ["app.mjs", fromProject, ".claude/settings.local.json"].map(
      (rel) => [rel, fingerprint(project, rel)],
    );
    const files = Object.fromEntries([
      ...honest,
      [outside, fingerprint(project, fromProject)],
      [".claude/tools/../../app.mjs", fingerprint(project, "app.mjs")],
    ]);
    write(project, RECORD, JSON.stringify({ files }));

    finished(await run(project, ["n", "y"]));

    ok(has(project, "app.mjs"));
    ok(existsSync(outside));
    match(read(project, ".claude/settings.local.json"), /"mine": true/);
  });

  it("counts as no record when it can't be read", async () => {
    const project = await installed();
    write(project, RECORD, "{not json");
    write(project, OWN_COMMAND, "my command\n");

    const result = await run(project, ["n", "n", "y"]);

    match(result.stdout, /Remove these 1 files\?/);
    finished(result);
    ok(recorded(project)[HOOK]);
  });
});

describe("upgrading an install with no record", { concurrency: true }, () => {
  async function unrecorded() {
    const project = await installed();
    rmSync(join(project, RECORD));
    write(project, ".claude/skills/commit/SKILL.md", "my skill\n");
    return project;
  }

  it("replaces a differing file on yes", async () => {
    const project = await unrecorded();

    const result = await run(project, ["y", "n", "y"]);

    match(result.stdout, /Remove these 1 files\?/);
    finished(result);
    strictEqual(result.status, 0);
    strictEqual(
      read(project, ".claude/skills/commit/SKILL.md"),
      read(strideRoot, ".claude/skills/commit/SKILL.md"),
    );
  });

  it("keeps a differing file on no and reports it", async () => {
    const project = await unrecorded();

    const result = await run(project, ["n", "n", "y"]);

    finished(result);
    strictEqual(result.status, 1);
    strictEqual(read(project, ".claude/skills/commit/SKILL.md"), "my skill\n");
  });

  it("asks nothing about removal in an empty project", async () => {
    const result = await run(newProject(), ["n"]);

    finished(result);
    ok(!ASKS_ABOUT_FILES.test(result.stdout), result.stdout);
  });

  it("never offers a retired path that this version ships", async () => {
    const stride = join(tmp, "relisting-stride");
    copyStride(stride);
    write(
      stride,
      "install/removed-paths.mjs",
      `export const REMOVED_PATHS = ["${HOOK}"];\n`,
    );
    const project = await installed();
    rmSync(join(project, RECORD));

    const result = await run(project, ["n", "y"], { stride });

    finished(result);
    ok(!ASKS_ABOUT_FILES.test(result.stdout), result.stdout);
  });
});

describe("running again after a cut-off", { concurrency: true }, () => {
  it("finishes when the old files were already cleared", async () => {
    const project = await installed();
    for (const dir of [".claude/commands", ".claude/tools", ".claude/hooks"]) {
      rmSync(join(project, dir), { recursive: true });
    }

    const result = await upgrade(project, ["n", "y"]);

    finished(result);
    strictEqual(result.status, 0);
    ok(!ASKS_ABOUT_FILES.test(result.stdout), result.stdout);
    ok(has(project, MOVED_WORKFLOW));
  });

  it("finishes when some new files were already copied", async () => {
    const project = await installed();
    for (const rel of [HOOK, MOVED_WORKFLOW, ADDED_TOOL]) {
      write(project, rel, read(nextStride, rel));
    }

    const result = await upgrade(project, ["n", "y"]);

    finished(result);
    strictEqual(result.status, 0);
    ok(!ASKS_ABOUT_FILES.test(result.stdout), result.stdout);
    strictEqual(has(project, WORKFLOW), false);
  });
});

describe("running inside stride's own repository", () => {
  it("stops before removing or writing anything", async () => {
    const repo = join(tmp, "own-repo");
    copyStride(repo);
    write(repo, RECORD, JSON.stringify({ files: {} }));
    write(repo, OWN_COMMAND, "work in progress\n");
    const files = filesUnder(repo);

    const result = await run(repo, ["y", "y", "y"]);

    strictEqual(result.status, 1);
    match(result.stderr, /stride's own repository/);
    deepStrictEqual(filesUnder(repo), files);
  });
});
