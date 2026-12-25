#!/usr/bin/env node
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, sep } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { codex } from "../install/agents/codex/index.mjs";
import { planCleanup, removeFiles } from "../install/cleanup.mjs";
import {
  hashEntry,
  isDanglingSymlink,
  isUnderSymlink,
  matchesEntry,
  walkFiles,
  writeEntry,
} from "../install/files.mjs";
import { buildSection, removeSection } from "../install/gitignore.mjs";
import { linearCommandLines } from "../install/linear-commands.mjs";
import { requirePrerequisites } from "../install/prereqs.mjs";
import { RECORD_PATH, readRecord, writeRecord } from "../install/record.mjs";
import { REMOVED_PATHS } from "../install/removed-paths.mjs";
import {
  SKILL_NAMES,
  skillCommandLines,
  skillFootprintLines,
} from "../install/shipped-skills.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");
const destRoot = process.cwd();

export const STRIDE_SETTINGS = {
  hooks: {
    UserPromptSubmit: [
      {
        hooks: [
          {
            type: "command",
            command:
              "$CLAUDE_PROJECT_DIR/.claude/hooks/userpromptsubmit/inject_design_principles.sh",
          },
        ],
      },
    ],
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: [
          {
            type: "command",
            command:
              "$CLAUDE_PROJECT_DIR/.claude/hooks/pretooluse/block_bare_git_commit.sh",
          },
        ],
      },
    ],
  },
  permissions: {
    deny: ["mcp__claude_ai_Linear__*"],
  },
};

let answers;

function openAnswers() {
  const reader = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return { reader, lines: reader[Symbol.asyncIterator]() };
}

async function ask(question) {
  answers ??= openAnswers();
  answers.reader.setPrompt(question);
  process.stdout.write(question);
  const { value, done } = await answers.lines.next();
  if (done) return new Promise(() => {});
  return value.trim().toLowerCase();
}

async function confirm(question) {
  const answer = await ask(`${question} [Y/n] `);
  return !answer || answer === "y" || answer === "yes";
}

export function deepMerge(base, overlay) {
  for (const [key, val] of Object.entries(overlay)) {
    base[key] = mergeValue(base[key], val);
  }
  return base;
}

export function mergeValue(existing, val) {
  if (isObject(existing) && isObject(val)) return deepMerge(existing, val);
  if (Array.isArray(existing) && Array.isArray(val))
    return dedupeHooks(existing, val);
  return val;
}

export function isObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

export function dedupeHooks(existing, incoming) {
  for (const item of incoming) {
    const isDupe = existing.some(
      (e) => JSON.stringify(e) === JSON.stringify(item),
    );
    if (!isDupe) existing.push(item);
  }
  return existing;
}

const DIRS = [
  ...SKILL_NAMES.map((skill) => `.claude/skills/${skill}`),
  ".claude/commands/linear",
  ".claude/hooks",
  ".claude/stride/docs/patterns/git",
  ".claude/stride/docs/concepts",
  ".claude/stride/docs/principles",
  ".claude/tools",
];

const HOOKS = [
  ".claude/hooks/check_commit_widths.py",
  ".claude/hooks/do_commit.sh",
  ".claude/hooks/pretooluse/block_bare_git_commit.py",
  ".claude/hooks/pretooluse/block_bare_git_commit.sh",
  ".claude/hooks/userpromptsubmit/inject_design_principles.sh",
];

const WORKTREES_DIR = ".claude/worktrees/";

const AGENTS = {
  claude: { root: ".claude", generates: [] },
  codex,
};

export function parseAgents(argv) {
  const flag = argv.indexOf("--agent");
  if (flag === -1) return ["claude"];
  const value = argv[flag + 1] ?? "";
  if (value === "all") return Object.keys(AGENTS);
  const names = value.split(",").filter(Boolean);
  const unknown = names.filter((name) => !(name in AGENTS));
  if (names.length === 0 || unknown.length > 0) {
    console.error(
      `\nERROR: unknown agent: ${unknown.join(", ") || "(none given)"}\n` +
        `Choose from: ${Object.keys(AGENTS).join(", ")}, or all.`,
    );
    process.exit(1);
  }
  return names;
}

function assertUnderAllowedDir(dir, agents) {
  const roots = [".claude", ...agents.map((name) => AGENTS[name].root)];
  if (roots.some((root) => dir === root || dir.startsWith(`${root}/`))) return;
  console.error(
    `\nERROR: refusing to write outside ${roots.join(", ")}: ${dir}\n` +
      `Stride only writes the footprints the selected agents own.`,
  );
  process.exit(1);
}

function sourceEntries(dir) {
  const srcDir = join(srcRoot, dir);
  if (!existsSync(srcDir)) return [];
  return walkFiles(srcDir).map((rel) => [
    `${dir}/${rel}`,
    { src: join(srcDir, rel) },
  ]);
}

function agentOptions(commandsRoot) {
  return { srcRoot, commandsRoot, skills: SKILL_NAMES };
}

function generators(names) {
  return names.map((name) => AGENTS[name]).filter((agent) => agent.files);
}

function shippedFiles(agents) {
  const generated = generators(agents).flatMap((agent) => [
    ...agent.files(agentOptions(srcRoot)),
  ]);
  return new Map([...DIRS.flatMap(sourceEntries), ...generated]);
}

// A file still as stride ships it is replaced without asking, even when what
// is generated for this project differs.
function planAction(entry, shipped, destFile) {
  if (!existsSync(destFile)) return "copy";
  if (statSync(destFile).isDirectory()) return "conflict";
  if (matchesEntry(entry, destFile)) return "skip";
  return shipped && matchesEntry(shipped, destFile) ? "copy" : "conflict";
}

const ACTIONS = {
  copy: (entry, rel, s) => {
    writeEntry(entry, join(destRoot, rel));
    s.copied.push(rel);
  },
  skip: (_entry, rel, s) => s.skipped.push(rel),
  conflict: (_entry, rel, s) => s.conflicts.push(rel),
};

function isBehindLink(entry, rel, record) {
  if (entry.rewritten) return isUnderSymlink(destRoot, rel);
  return record?.has(rel) && isUnderSymlink(destRoot, dirname(rel));
}

// A recorded file behind a linked folder, and a file with rewritten links
// behind any link, is neither asked about nor written, and a file the person
// has already chosen to keep is not asked about again.
async function installFile(entry, rel, run, summary) {
  const dest = join(destRoot, rel);
  if (isBehindLink(entry, rel, run.record)) {
    const same = existsSync(dest) && matchesEntry(entry, dest);
    summary[same ? "skipped" : "linked"].push(rel);
    return;
  }
  const action = planAction(entry, run.shipped.get(rel), dest);
  const asks = action === "conflict" && !run.kept.includes(rel);
  if (asks && (await confirm(`Overwrite ${rel} with stride's copy?`))) {
    ACTIONS.copy(entry, rel, summary);
    return;
  }
  ACTIONS[action](entry, rel, summary);
}

function emptySummary() {
  return { copied: [], skipped: [], conflicts: [], linked: [] };
}

function isSymlinkedRoot(rootPath) {
  return existsSync(rootPath) && lstatSync(rootPath).isSymbolicLink();
}

function symlinkedRootMatches(entries) {
  return entries.every(([rel, entry]) => {
    const dest = join(destRoot, rel);
    return existsSync(dest) && matchesEntry(entry, dest);
  });
}

async function resolveSymlinkedRoot(dir, entries, summary) {
  const rootPath = join(destRoot, dir);
  const matches = symlinkedRootMatches(entries);
  const question = `Overwrite ${dir} (symlinked → ${realpathSync(rootPath)}) with stride's copy?`;
  if (!(await confirm(question))) {
    const bucket = matches ? "skipped" : "conflicts";
    summary[bucket].push(...entries.map(([rel]) => rel));
    return;
  }
  unlinkSync(rootPath);
  for (const [rel, entry] of entries) ACTIONS.copy(entry, rel, summary);
}

function removeDanglingSymlink(dir) {
  const path = join(destRoot, dir);
  if (isDanglingSymlink(path)) unlinkSync(path);
}

async function installDir(dir, agents, run, summary) {
  const entries = sourceEntries(dir);
  if (entries.length === 0) return;
  assertUnderAllowedDir(dir, agents);
  removeDanglingSymlink(dir);
  if (isSymlinkedRoot(join(destRoot, dir))) {
    await resolveSymlinkedRoot(dir, entries, summary);
    return;
  }
  for (const [rel, entry] of entries) {
    await installFile(entry, rel, run, summary);
  }
}

function makeExecutable(hook) {
  const path = join(destRoot, hook);
  if (existsSync(path)) chmodSync(path, 0o755);
}

async function copyFiles(agents, run) {
  const summary = emptySummary();
  for (const dir of DIRS) await installDir(dir, agents, run, summary);
  HOOKS.forEach(makeExecutable);
  return summary;
}

// Generated from the installed commands, so the person's own commands get a
// generated skill too.
async function installAgent(agent, run) {
  const options = agentOptions(destRoot);
  const files = agent.files(options);
  [...files.keys()].map((rel) => dirname(rel)).forEach(removeDanglingSymlink);
  const summary = emptySummary();
  for (const [rel, entry] of files) {
    await installFile(entry, rel, run, summary);
  }
  console.log(`\n${agent.report(options).join("\n")}`);
  return { files, summary };
}

async function confirmRemoval(changed) {
  console.log("\nThese files don't match stride's, so it asks first:");
  for (const rel of changed) console.log(`  ${rel}`);
  return confirm(`Remove these ${changed.length} files?`);
}

// Returns the changed files the person chose to keep.
async function clearPreviousInstall(plan) {
  const remove =
    plan.changed.length > 0 && (await confirmRemoval(plan.changed));
  removeFiles(destRoot, remove ? [...plan.stale, ...plan.changed] : plan.stale);
  return remove ? [] : plan.changed;
}

function isInstalled(rel, entry) {
  const path = join(destRoot, rel);
  return (
    existsSync(path) && statSync(path).isFile() && matchesEntry(entry, path)
  );
}

// An earlier entry stays while its file does: it was kept, skipped behind a
// symlink, or belongs to an agent this install left alone.
function recordInstall(shipped, previous) {
  const written = [...shipped]
    .filter(([rel, entry]) => isInstalled(rel, entry))
    .map(([rel, entry]) => [rel, hashEntry(entry)]);
  const carried = [...(previous ?? [])].filter(([rel]) =>
    existsSync(join(destRoot, rel)),
  );
  writeRecord(destRoot, new Map([...carried, ...written]));
}

// The record entries of an agent this install leaves out stay untouched.
function untouchedRoots(agents) {
  const left = Object.keys(AGENTS).filter((name) => !agents.includes(name));
  return generators(left).map((agent) => agent.root);
}

async function installFiles(agents) {
  const record = readRecord(destRoot);
  const shipped = shippedFiles(agents);
  const retired = record ? [] : retiredPresent(shipped);
  const untouched = untouchedRoots(agents);
  const plan = planCleanup({ destRoot, shipped, record, untouched, retired });
  const kept = await clearPreviousInstall(plan);
  const run = { record, shipped, kept };
  const summary = await copyFiles(agents, run);
  logCopiedFiles(summary);
  const written = new Map(shipped);
  const differing = [...summary.conflicts];
  const linked = [...summary.linked];
  for (const agent of generators(agents)) {
    const installed = await installAgent(agent, run);
    for (const [rel, entry] of installed.files) written.set(rel, entry);
    differing.push(...installed.summary.conflicts);
    linked.push(...installed.summary.linked);
  }
  await pruneRetired(retired);
  recordInstall(written, record);
  return { kept, differing, linked };
}

function logList(heading, paths) {
  if (paths.length === 0) return;
  console.log(`\n${heading}`);
  for (const rel of paths) console.log(`  ${rel}`);
}

function reportKept({ kept, differing, linked }) {
  const same = kept.filter((rel) => !differing.includes(rel));
  logList("Kept these files as they are:", same);
  logList("Not updated, because they sit behind a symlink:", linked);
  if (differing.length === 0) return;
  console.error("\nERROR: target files differ from stride's source:");
  for (const rel of differing) console.error(`  ${rel}`);
  console.error("\nResolve manually (diff or replace) and re-run.");
  process.exitCode = 1;
}

function mergeSettings() {
  const settingsPath = join(destRoot, ".claude/settings.local.json");
  mkdirSync(dirname(settingsPath), { recursive: true });

  let settings = {};
  if (existsSync(settingsPath)) {
    settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  }

  deepMerge(settings, STRIDE_SETTINGS);
  writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`);
}

function installHeader({ copied, skipped }) {
  if (skipped.length === 0) return "Installed to .claude/:";
  return `Installed to .claude/ (${copied.length} new, ${skipped.length} already matched):`;
}

function logCopiedFiles(totals) {
  console.log(`\n${installHeader(totals)}`);
  for (const line of skillFootprintLines()) console.log(line);
  console.log("  commands/linear/    (Linear workflow commands)");
  console.log("  hooks/              (commit hook scripts)");
  console.log("  stride/docs/        (principles, patterns, concepts)");
  console.log(
    "  tools/              (Linear API client, cross-model feedback, fast_tests.py test timing)",
  );
}

async function installHookConfig() {
  const existed = existsSync(join(destRoot, ".claude/settings.local.json"));
  const question =
    "\nMerge hook config into existing .claude/settings.local.json?";
  if (existed && !(await confirm(question))) {
    console.log(
      "Skipped settings merge. You can add the hooks manually — see README.",
    );
    return false;
  }
  mergeSettings();
  console.log(
    existed
      ? "Merged hooks into .claude/settings.local.json"
      : "Created .claude/settings.local.json with hook config",
  );
  return true;
}

function logAvailableSkills() {
  console.log("\nDone. Available skills:");
  for (const line of skillCommandLines()) console.log(line);
  for (const line of linearCommandLines(srcRoot)) console.log(line);
  console.log(
    "\nNext: run /vision to author your project's guiding light. Every /linear:* command reads VISION.md before deciding anything — without one, /linear:plan-work refuses to draft.\n",
  );
}

function gitignoreEntries(agents, outsideSection) {
  const entries = DIRS.filter((d) => d !== ".claude/hooks").map((d) => `${d}/`);
  const generated = agents.flatMap((name) => AGENTS[name].generates);
  const listed = new Set(outsideSection.split("\n").map((line) => line.trim()));
  const worktrees = listed.has(WORKTREES_DIR) ? [] : [WORKTREES_DIR];
  return [...entries, ...generated, ...HOOKS, ...worktrees, RECORD_PATH].sort();
}

function writeGitignoreSection(agents) {
  const path = join(destRoot, ".gitignore");
  const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
  const stripped = removeSection(existing);
  const prefix = stripped ? `${stripped.trimEnd()}\n\n` : "";
  const section = buildSection(gitignoreEntries(agents, stripped));
  writeFileSync(path, `${prefix}${section}\n`);
}

async function configureGitignore(agents) {
  if (!(await confirm("\nAdd stride paths to .gitignore?"))) {
    console.log("Skipped .gitignore update");
    return;
  }
  writeGitignoreSection(agents);
  console.log("Updated .gitignore with stride paths");
}

function retiredPresent(shipped) {
  return REMOVED_PATHS.filter(
    (rel) =>
      !shipped.has(rel) &&
      !isUnderSymlink(destRoot, rel) &&
      existsSync(join(destRoot, rel)),
  );
}

async function pruneRetired(retired) {
  if (retired.length === 0) return;
  console.log(
    "\nThese files are from an older stride version and are no longer shipped:",
  );
  for (const rel of retired) console.log(`  ${rel}`);
  if (!(await confirm("Remove them?"))) {
    console.log("Skipped — left the older files in place.");
    return;
  }
  removeFiles(destRoot, retired);
  console.log(
    `Removed ${retired.length} file(s) from an older stride version.`,
  );
}

function refuseIfInsideClaudeDir() {
  const cwd = process.cwd();
  if (!cwd.split(sep).includes(".claude")) return;
  console.error(
    `\nERROR: stride must be run from a project root, not from inside a .claude/ directory.\n` +
      `You appear to be in: ${cwd}\n` +
      `cd to your project root and re-run.`,
  );
  process.exit(1);
}

function refuseInStrideRepo() {
  if (!existsSync(join(destRoot, "install/shipped-skills.mjs"))) return;
  console.error(
    "\nERROR: this is stride's own repository. Installing here would remove the files it is about to copy.",
  );
  process.exit(1);
}

async function main() {
  refuseIfInsideClaudeDir();
  refuseInStrideRepo();
  const agents = parseAgents(process.argv);
  console.log("\nstride — All the speed. None of the mess.\n");
  requirePrerequisites();
  const result = await installFiles(agents);
  await configureGitignore(agents);
  if (await installHookConfig()) logAvailableSkills();
  reportKept(result);
}

function isMainModule() {
  if (!process.argv[1]) return false;
  return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) main().finally(() => answers?.reader.close());
