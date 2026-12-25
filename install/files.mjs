import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";

const EXCLUDE = new Set(["tests", "__pycache__"]);

export function walkFiles(root, base = root) {
  const paths = [];
  for (const entry of readdirSync(root)) {
    if (EXCLUDE.has(entry)) continue;
    const full = join(root, entry);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) paths.push(...walkFiles(full, base));
    else paths.push(relative(base, full));
  }
  return paths;
}

// A skill path left as a symlink to a directory that has since moved would
// make mkdir throw ENOENT part-way through the install. Stride owns these
// names, so a dead link is replaced with the real files.
export function isDanglingSymlink(path) {
  try {
    return lstatSync(path).isSymbolicLink() && !existsSync(path);
  } catch {
    return false;
  }
}

export function hashFile(path) {
  return hashContent(readFileSync(path));
}

function hashContent(content) {
  return createHash("sha256").update(content).digest("hex");
}

// A shipped file is either a source file to copy or text made at install time.
export function hashEntry({ src, content }) {
  return src ? hashFile(src) : hashContent(content);
}

export function matchesEntry(entry, destFile) {
  return hashEntry(entry) === hashFile(destFile);
}

export function writeEntry({ src, content }, destFile) {
  mkdirSync(dirname(destFile), { recursive: true });
  if (src) copyFileSync(src, destFile);
  else writeFileSync(destFile, content);
}

export function isUnderSymlink(root, rel) {
  let current = root;
  for (const part of rel.split("/")) {
    current = join(current, part);
    if (isSymlink(current)) return true;
  }
  return false;
}

function isSymlink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}
