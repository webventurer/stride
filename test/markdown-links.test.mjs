import { deepStrictEqual, ok } from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const STRIDE_PAGES = /^\.claude\/(commands|skills|stride)\//;
const REFERENCE = ".claude/commands/linear/reference";

const markdown = execFileSync("git", ["ls-files", "*.md"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean);

function prose(text) {
  let fence;
  const kept = text.split("\n").filter((line) => {
    const marker = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
    if (!fence) {
      fence = marker?.[1];
      return !marker;
    }
    if (marker?.[1].startsWith(fence) && !marker[2].trim()) fence = undefined;
    return false;
  });
  return kept.join("\n");
}

function read(path) {
  return readFileSync(join(root, path), "utf8");
}

function fileLinks(path, content = read(path)) {
  const text = prose(content);
  return [...text.matchAll(/\]\(<?([^)\s>]+)/g)]
    .map(([, target]) => target)
    .filter((target) => !/^[a-z]+:/i.test(target))
    .map((target) => {
      const [name, heading] = target.split("#");
      const file = name
        ? resolve(root, dirname(path), decodeURI(name))
        : join(root, path);
      return { target, file, heading };
    });
}

function headings(file) {
  const text = prose(readFileSync(file, "utf8"));
  return [...text.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map(([, title]) =>
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .replaceAll(" ", "-"),
  );
}

function missingHeadings(pages, wanted = () => true) {
  return pages.flatMap((path) =>
    fileLinks(path)
      .filter(
        ({ file, heading }) =>
          heading && file.endsWith(".md") && existsSync(file),
      )
      .filter((link) => wanted(link))
      .filter(({ file, heading }) => !headings(file).includes(heading))
      .map((link) => `${path}: ${link.target}`),
  );
}

function broken(pages, wanted = () => true) {
  return pages.flatMap((path) =>
    fileLinks(path)
      .filter((link) => wanted(link) && !existsSync(link.file))
      .map((link) => `${path}: ${link.target}`),
  );
}

function namesReferencePage({ target, file }) {
  return (
    file.startsWith(join(root, REFERENCE)) ||
    target.includes("linear/reference")
  );
}

const COMMAND = /^\.claude\/commands\/linear\/(recovery\/)?[^/]+\.md$/;
const WRITTEN =
  /(?<![\w./-])(?:\.claude\/commands\/linear\/)?reference\/[\w./-]*\.md/g;

function writtenPaths(text) {
  return [...text.matchAll(WRITTEN)].map(([written]) => written);
}

// The short form `reference/...` means a Linear page, or a page in the
// writing skill's own reference folder.
function writtenTargets(path, written) {
  if (written.startsWith(".claude/")) return [written];
  const skill = path.match(/^\.claude\/skills\/[^/]+/)?.[0];
  const linear = join(dirname(REFERENCE), written);
  return skill ? [linear, join(skill, written)] : [linear];
}

function missingPaths(files) {
  return Object.entries(files).flatMap(([path, text]) =>
    writtenPaths(text)
      .filter((written) =>
        writtenTargets(path, written).every((target) => !(target in files)),
      )
      .map((written) => `${path}: ${written}`),
  );
}

function pointers(path, text) {
  return [
    ...fileLinks(path, text).map(({ file }) => relative(root, file)),
    ...writtenPaths(text).flatMap((written) => writtenTargets(path, written)),
  ];
}

function unreached(files) {
  const pages = Object.keys(files).filter((path) =>
    path.startsWith(`${REFERENCE}/`),
  );
  const reached = new Set(
    Object.keys(files).filter((path) => COMMAND.test(path)),
  );
  for (const path of reached) {
    for (const target of pointers(path, files[path])) {
      if (pages.includes(target)) reached.add(target);
    }
  }
  return pages.filter((page) => !reached.has(page));
}

describe("reference pages", () => {
  const files = Object.fromEntries(
    markdown
      .filter((path) => /^\.claude\/(commands|skills)\//.test(path))
      .map((path) => [path, read(path)]),
  );
  const command = ".claude/commands/linear/start.md";
  const linked = `${REFERENCE}/linked.md`;
  const named = `${REFERENCE}/reviews/named.md`;
  const lost = `${REFERENCE}/lost.md`;

  it("are each reached from a command", () => {
    ok(Object.keys(files).some((path) => path.startsWith(`${REFERENCE}/`)));
    deepStrictEqual(unreached(files), []);
  });

  it("are all there wherever a path to one is written out", () => {
    ok(Object.values(files).flatMap(writtenPaths).length > 10);
    deepStrictEqual(missingPaths(files), []);
  });

  it("count as unreached when only an unreached page points at them", () => {
    const made = {
      [command]: "[one](reference/linked.md)",
      [linked]: "Read `.claude/commands/linear/reference/reviews/named.md`.",
      [named]: "",
      [lost]: "[itself](lost.md)",
    };

    deepStrictEqual(unreached(made), [lost]);
  });

  it("are reported when a written-out path opens nothing", () => {
    const skill = ".claude/skills/mine/SKILL.md";
    const made = {
      [command]: "Read reference/linked.md and `reference/gone.md`.",
      [linked]: "",
      [skill]:
        "Read reference/own.md, not .claude/commands/linear/reference/own.md.",
      ".claude/skills/mine/reference/own.md": "",
    };

    deepStrictEqual(missingPaths(made), [
      `${command}: reference/gone.md`,
      `${skill}: .claude/commands/linear/reference/own.md`,
    ]);
  });
});

describe("markdown links", () => {
  const stridePages = markdown.filter((path) => STRIDE_PAGES.test(path));
  const otherPages = markdown.filter((path) => !STRIDE_PAGES.test(path));

  it("open a file from every command, skill and stride page", () => {
    ok(stridePages.flatMap((path) => fileLinks(path)).length > 100);
    deepStrictEqual(broken(stridePages), []);
  });

  it("open a reference page from every other markdown file", () => {
    ok(otherPages.flatMap((path) => fileLinks(path)).some(namesReferencePage));
    deepStrictEqual(broken(otherPages, namesReferencePage), []);
  });

  it("name a heading the linked page holds", () => {
    deepStrictEqual(missingHeadings(stridePages), []);
    deepStrictEqual(missingHeadings(otherPages, namesReferencePage), []);
  });
});
