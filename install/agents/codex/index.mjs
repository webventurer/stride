import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { walkFiles } from "../../files.mjs";
import { HOOKS_FILE, renderCodexHooks } from "./hooks.mjs";
import { COMMANDS_ROOT, renderCodexSkills, SKILLS_ROOT } from "./skills.mjs";

export const codex = {
  root: ".codex",
  generates: [`${SKILLS_ROOT}/`, HOOKS_FILE],

  files({ srcRoot, commandsRoot, skills }) {
    const commandSkills = renderCodexSkills(commandsRoot, {
      skipUndescribed: commandsRoot !== srcRoot,
    });
    return new Map([
      ...skills.flatMap((name) => skillFiles(srcRoot, name)),
      ...commandSkills.map(({ name, content }) => [
        `${SKILLS_ROOT}/${name}/SKILL.md`,
        { content },
      ]),
      [HOOKS_FILE, { content: renderCodexHooks() }],
    ]);
  },

  report({ commandsRoot, skills }) {
    const commands = renderCodexSkills(commandsRoot, {
      skipUndescribed: true,
    }).length;
    return [
      `Set up Codex CLI in ${SKILLS_ROOT}/: ${skills.length} skill(s), ${commands} command skill(s).`,
      `Wrote ${HOOKS_FILE} — trust the hooks with /hooks in Codex or they will not run.`,
    ];
  },

  uninstall({ srcRoot, destRoot, skills }) {
    rmSync(join(destRoot, HOOKS_FILE), { force: true });
    for (const name of generatedNames(srcRoot, skills)) {
      rmSync(join(destRoot, SKILLS_ROOT, name), {
        recursive: true,
        force: true,
      });
    }
  },
};

function skillFiles(srcRoot, name) {
  const srcDir = join(srcRoot, ".claude/skills", name);
  return walkFiles(srcDir).map((rel) => [
    `${SKILLS_ROOT}/${name}/${rel}`,
    { src: join(srcDir, rel) },
  ]);
}

function generatedNames(srcRoot, skills) {
  const commandsDir = join(srcRoot, COMMANDS_ROOT, "linear");
  if (!existsSync(commandsDir)) return skills;
  const commands = walkFiles(commandsDir)
    .filter((rel) => rel.endsWith(".md") && !rel.includes("/"))
    .map((rel) => `linear-${rel.replace(/\.md$/, "")}`);
  return [...skills, ...commands];
}
