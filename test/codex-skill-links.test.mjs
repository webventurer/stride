import { deepStrictEqual, ok, strictEqual } from "node:assert";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = ".claude/skills/vision/SKILL.md";
const LINKED_FOLDER = ".codex/skills/vision";
const LINKED_FILE = ".codex/skills/vision-evolve/SKILL.md";

const tmp = mkdtempSync("/tmp/stride-codex-links-");

function install(project, ...args) {
  return execFileSync(
    process.execPath,
    [join(strideRoot, "bin/install.mjs"), ...args],
    { cwd: project, input: "y\n".repeat(20), encoding: "utf8" },
  );
}

function newProject() {
  return mkdtempSync(join(tmp, "project-"));
}

function relativeLinks(file) {
  const prose = readFileSync(file, "utf8").replace(/^```[\s\S]*?^```/gm, "");
  return [...prose.matchAll(/\]\(([^)\s#]+)/g)]
    .map(([, target]) => target)
    .filter((target) => !/^[a-z]+:/i.test(target));
}

after(() => rmSync(tmp, { recursive: true, force: true }));

describe("the Codex copies of stride's skills", () => {
  const project = newProject();
  before(() => install(project, "--agent", "codex"));

  it("open a file from every relative link", () => {
    const skills = join(project, ".codex/skills");
    const links = readdirSync(skills, { recursive: true })
      .filter((rel) => rel.endsWith(".md"))
      .map((rel) => join(skills, rel))
      .flatMap((file) =>
        relativeLinks(file).map((target) => ({ file, target })),
      );
    const dead = links
      .filter(({ file, target }) => !existsSync(resolve(file, "..", target)))
      .map(({ file, target }) => `${relative(project, file)}: ${target}`);

    ok(links.length > 12);
    deepStrictEqual(dead, []);
  });

  it("are not asked about on a second install", () => {
    const output = install(project, "--agent", "codex");

    ok(!/Remove |Overwrite /.test(output), output);
  });
});

describe("a skill folder or file the person linked under .codex/skills/", () => {
  it("is left as it is, with no rewritten link written through it", () => {
    const project = newProject();
    install(project);
    const linked = [
      [LINKED_FOLDER, "../../.claude/skills/vision", SKILL],
      [
        LINKED_FILE,
        "../../../.claude/skills/vision-evolve/SKILL.md",
        ".claude/skills/vision-evolve/SKILL.md",
      ],
    ];
    for (const [link, target] of linked) {
      mkdirSync(join(project, dirname(link)), { recursive: true });
      symlinkSync(target, join(project, link));
    }

    install(project, "--agent", "codex");

    for (const [link, , source] of linked) {
      ok(lstatSync(join(project, link)).isSymbolicLink(), link);
      strictEqual(
        readFileSync(join(project, source), "utf8"),
        readFileSync(join(strideRoot, source), "utf8"),
        source,
      );
    }
  });
});
