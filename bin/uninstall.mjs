#!/usr/bin/env node

import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { codex } from "../install/agents/codex/index.mjs";
import { removeJunkFolders } from "../install/cleanup.mjs";
import { isUnderSymlink } from "../install/files.mjs";
import { removeSection } from "../install/gitignore.mjs";
import { RECORD_PATH } from "../install/record.mjs";
import {
  SKILL_NAMES,
  skillFootprintLines,
} from "../install/shipped-skills.mjs";
import { STRIDE_SETTINGS } from "./install.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");
const destRoot = process.cwd();

const DIRS = [
  ...SKILL_NAMES.map((skill) => `.claude/skills/${skill}`),
  ".claude/commands/linear",
  ".claude/hooks",
  ".claude/stride/docs/patterns/git",
  ".claude/stride/docs/concepts",
  ".claude/stride/docs/principles",
  ".claude/tools",
];

const HOOK_MATCHERS = [
  "block_bare_git_commit.sh",
  "inject_design_principles.sh",
];

function walkFiles(root, base = root) {
  const paths = [];
  for (const entry of readdirSync(root)) {
    const full = join(root, entry);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) paths.push(...walkFiles(full, base));
    else paths.push(relative(base, full));
  }
  return paths;
}

function removeRecord() {
  if (isUnderSymlink(destRoot, RECORD_PATH)) return;
  rmSync(join(destRoot, RECORD_PATH), { force: true });
}

function removeStrideFiles(dir) {
  const srcDir = join(srcRoot, dir);
  const destDir = join(destRoot, dir);
  if (!existsSync(srcDir) || !existsSync(destDir)) return;
  for (const rel of walkFiles(srcDir)) {
    const target = join(destDir, rel);
    if (existsSync(target)) unlinkSync(target);
  }
  pruneEmptyDirs(destDir);
  pruneEmptyAncestors(destDir);
}

function pruneEmptyDirs(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (lstatSync(full).isDirectory()) pruneEmptyDirs(full);
  }
  if (readdirSync(dir).length === 0) rmdirSync(dir);
}

function pruneEmptyAncestors(dir) {
  const claudeRoot = join(destRoot, ".claude");
  let current = dirname(dir);
  while (current.length > claudeRoot.length && current.startsWith(claudeRoot)) {
    if (!existsSync(current) || readdirSync(current).length > 0) return;
    rmdirSync(current);
    current = dirname(current);
  }
}

export function isStrideHook(entry) {
  return HOOK_MATCHERS.some((m) => JSON.stringify(entry).includes(m));
}

export function removeStrideHooks(settings) {
  if (!settings.hooks) return;

  for (const event of ["UserPromptSubmit", "PreToolUse", "PostToolUse"]) {
    const hooks = settings.hooks[event];
    if (!Array.isArray(hooks)) continue;
    settings.hooks[event] = hooks.filter((h) => !isStrideHook(h));
    if (settings.hooks[event].length === 0) delete settings.hooks[event];
  }
}

function removeStrideDenials(settings) {
  const denied = settings.permissions?.deny;
  if (!Array.isArray(denied)) return;
  settings.permissions.deny = denied.filter(
    (rule) => !STRIDE_SETTINGS.permissions.deny.includes(rule),
  );
  dropIfEmpty(settings.permissions, "deny");
  dropIfEmpty(settings, "permissions");
}

function dropIfEmpty(parent, key) {
  if (parent[key] && Object.keys(parent[key]).length === 0) delete parent[key];
}

export function removeStrideSettings(settings) {
  removeStrideHooks(settings);
  dropIfEmpty(settings, "hooks");
  removeStrideDenials(settings);
}

function cleanSettingsFile() {
  const settingsPath = join(destRoot, ".claude/settings.local.json");
  if (!existsSync(settingsPath)) return;

  const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  removeStrideSettings(settings);
  writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`);
}

function removeGitignoreSection() {
  const path = join(destRoot, ".gitignore");
  if (!existsSync(path)) return;
  const stripped = removeSection(readFileSync(path, "utf8"));
  if (!stripped.trim()) {
    unlinkSync(path);
    return;
  }
  writeFileSync(path, stripped.endsWith("\n") ? stripped : `${stripped}\n`);
}

const AGENTS = [codex];

function uninstallAgent(agent) {
  agent.uninstall({ srcRoot, destRoot, skills: SKILL_NAMES });
  pruneEmptyDirs(join(destRoot, agent.root));
}

function refuseInStrideRepo() {
  if (!existsSync(join(destRoot, "bin/install.mjs"))) return;
  console.error("Cannot uninstall from the stride repo itself.");
  process.exit(1);
}

function main() {
  refuseInStrideRepo();
  console.log("\nstride — uninstalling\n");

  removeRecord();
  DIRS.forEach(removeStrideFiles);
  removeJunkFolders(destRoot, ".claude/stride");
  AGENTS.forEach(uninstallAgent);
  cleanSettingsFile();
  removeGitignoreSection();

  console.log("Removed stride files from .claude/:");
  for (const line of skillFootprintLines()) console.log(line);
  console.log("  commands/linear/    (Linear workflow commands)");
  console.log("  hooks/              (commit hook scripts)");
  console.log("  stride/docs/        (principles, patterns, concepts)");
  console.log("  tools/              (cross-model feedback script)");
  console.log("  hooks config        (from settings.local.json)");
  console.log(
    "\nOther files in shared directories (codefu symlinks, your own hooks) left untouched.",
  );
  console.log("Done.\n");
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) main();
