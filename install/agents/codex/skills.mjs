// Renders one Codex skill per stride command. Codex has no namespaced slash
// commands, so `/linear:start` can't survive the mapping — each command becomes
// a skill invoked as `$linear-start`, pointing at the command file rather than
// copying it, so `.claude/commands/` stays the only place a body is authored.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const COMMANDS_ROOT = ".claude/commands";
export const SKILLS_ROOT = ".codex/skills";

const NAMESPACE = "linear";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SKILL_TEMPLATE = join(__dirname, "templates/codex-skill.md");

export function renderCodexSkills(repoRoot, { skipUndescribed } = {}) {
  const commandsDir = join(repoRoot, COMMANDS_ROOT, NAMESPACE);
  return commandFiles(commandsDir)
    .filter((file) => !skipUndescribed || description(commandsDir, file))
    .map((file) => planSkill(commandsDir, file))
    .map((skill) => ({ name: skill.name, content: renderSkill(skill) }));
}

function commandFiles(commandsDir) {
  return readdirSync(commandsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();
}

function description(commandsDir, file) {
  return frontmatterDescription(readFileSync(join(commandsDir, file), "utf8"));
}

function planSkill(commandsDir, file) {
  const summary = description(commandsDir, file);
  if (!summary) {
    throw new Error(
      `${join(COMMANDS_ROOT, NAMESPACE, file)} has no frontmatter description — ` +
        "Codex skips commands without one, so add a description before rendering.",
    );
  }
  const stem = file.replace(/\.md$/, "");
  return {
    name: `${NAMESPACE}-${stem}`,
    description: summary,
    commandRef: `${COMMANDS_ROOT}/${NAMESPACE}/${file}`,
  };
}

function frontmatterDescription(content) {
  const frontmatter = content.match(/^---\n([\s\S]*?)\n---\n/);
  if (!frontmatter) return null;
  const description = frontmatter[1].match(/^description:[ \t]*(.+)$/m);
  return description ? description[1].trim() : null;
}

function renderSkill({ name, description, commandRef }) {
  return fillTemplate(readFileSync(SKILL_TEMPLATE, "utf8"), {
    NAME: name,
    DESCRIPTION: description,
    COMMAND_REF: commandRef,
  });
}

function fillTemplate(template, values) {
  return template.replace(
    /\{\{(\w+)\}\}/g,
    (placeholder, key) => values[key] ?? placeholder,
  );
}
