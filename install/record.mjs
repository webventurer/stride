// The record of what the last install wrote: each file's path and the
// fingerprint of its contents. The next install removes from it, so a path
// outside what stride writes is dropped on reading, whatever the file says.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const RECORD_PATH = ".claude/stride/install-record.json";

const FOLDERS = [
  ".claude/commands/linear/",
  ".claude/hooks/",
  ".claude/skills/",
  ".claude/stride/",
  ".claude/tools/",
  ".codex/skills/",
];

const SINGLE_FILES = [".codex/hooks.json"];

function isStridePath(rel) {
  if (rel.split("/").some((part) => ["", ".", ".."].includes(part))) {
    return false;
  }
  return (
    SINGLE_FILES.includes(rel) ||
    FOLDERS.some((folder) => rel.startsWith(folder))
  );
}

export function readRecord(destRoot) {
  try {
    const { files } = JSON.parse(
      readFileSync(join(destRoot, RECORD_PATH), "utf8"),
    );
    if (!files || typeof files !== "object" || Array.isArray(files))
      return null;
    return new Map(Object.entries(files).filter(([rel]) => isStridePath(rel)));
  } catch {
    return null;
  }
}

export function writeRecord(destRoot, files) {
  const path = join(destRoot, RECORD_PATH);
  const sorted = Object.fromEntries([...files].sort());
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify({ files: sorted }, null, 2)}\n`);
}
