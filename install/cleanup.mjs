// Clears what an earlier install wrote, before the new files are copied.
// Stride's own folders are cleared whole; everywhere else only the recorded
// files go. A file the person changed is handed back for them to decide, and
// nothing is ever removed through a symlink.

import {
  existsSync,
  lstatSync,
  readdirSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { hashFile, isUnderSymlink, matchesEntry } from "./files.mjs";
import { RECORD_PATH } from "./record.mjs";
import { SKILL_NAMES } from "./shipped-skills.mjs";

const OWN_FOLDERS = [
  ".claude/commands/linear",
  ...SKILL_NAMES.map((skill) => `.claude/skills/${skill}`),
  ".claude/stride",
];

const JUNK = new Set([".DS_Store", "__pycache__"]);

function isFile(path) {
  return existsSync(path) && lstatSync(path).isFile();
}

function filesIn(destRoot, folder) {
  const full = join(destRoot, folder);
  if (!existsSync(full) || isUnderSymlink(destRoot, folder)) return [];
  return readdirSync(full, { withFileTypes: true })
    .filter((entry) => !JUNK.has(entry.name))
    .flatMap((entry) => {
      const rel = `${folder}/${entry.name}`;
      if (entry.isDirectory()) return filesIn(destRoot, rel);
      return entry.isFile() ? [rel] : [];
    });
}

function candidates(destRoot, record, untouched) {
  const recorded = [...(record?.keys() ?? [])].filter(
    (rel) => !untouched.some((root) => rel.startsWith(`${root}/`)),
  );
  const own = OWN_FOLDERS.flatMap((folder) => filesIn(destRoot, folder));
  return [...new Set([...own, ...recorded])].filter(
    (rel) =>
      rel !== RECORD_PATH &&
      !isUnderSymlink(destRoot, rel) &&
      isFile(join(destRoot, rel)),
  );
}

// A file already matching the version being installed is left where it is:
// removing it only to write the same bytes back changes nothing.
export function planCleanup({ destRoot, shipped, record, untouched, retired }) {
  const stale = [];
  const changed = [];
  for (const rel of candidates(destRoot, record, untouched)) {
    const path = join(destRoot, rel);
    const entry = shipped.get(rel);
    if (retired.includes(rel) || (entry && matchesEntry(entry, path))) continue;
    (record?.get(rel) === hashFile(path) ? stale : changed).push(rel);
  }
  return { stale, changed: changed.sort() };
}

function holdsOnlyJunk(dir) {
  return readdirSync(dir).every((name) => JUNK.has(name));
}

function pruneEmptyFolders(destRoot, rel) {
  const top = join(destRoot, rel.split("/")[0]);
  let current = dirname(join(destRoot, rel));
  while (current !== top && holdsOnlyJunk(current)) {
    rmSync(current, { recursive: true });
    current = dirname(current);
  }
}

export function removeJunkFolders(destRoot, folder) {
  const full = join(destRoot, folder);
  if (!existsSync(full) || isUnderSymlink(destRoot, folder)) return;
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    if (entry.isDirectory() && !JUNK.has(entry.name)) {
      removeJunkFolders(destRoot, `${folder}/${entry.name}`);
    }
  }
  if (holdsOnlyJunk(full)) rmSync(full, { recursive: true });
}

export function removeFiles(destRoot, paths) {
  for (const rel of paths) {
    unlinkSync(join(destRoot, rel));
    pruneEmptyFolders(destRoot, rel);
  }
}
