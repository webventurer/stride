import { deepStrictEqual, ok } from "node:assert";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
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

function fileLinks(path) {
  const text = prose(readFileSync(join(root, path), "utf8"));
  return [...text.matchAll(/\]\(<?([^)\s>]+)/g)]
    .map(([, target]) => target)
    .filter((target) => !/^([a-z]+:|#)/i.test(target))
    .map((target) => ({
      target,
      file: resolve(root, dirname(path), decodeURI(target.split("#")[0])),
    }));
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

describe("markdown links", () => {
  const stridePages = markdown.filter((path) => STRIDE_PAGES.test(path));
  const otherPages = markdown.filter((path) => !STRIDE_PAGES.test(path));

  it("open a file from every command, skill and stride page", () => {
    ok(stridePages.flatMap(fileLinks).length > 100);
    deepStrictEqual(broken(stridePages), []);
  });

  it("open a reference page from every other markdown file", () => {
    ok(otherPages.flatMap(fileLinks).some(namesReferencePage));
    deepStrictEqual(broken(otherPages, namesReferencePage), []);
  });
});
