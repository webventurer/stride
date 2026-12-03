export const SHIPPED_SKILLS = [
  {
    name: "vision",
    blurb: "project Vision authoring skill",
    usage: "author the project Vision (run this first)",
  },
  {
    name: "vision-evolve",
    blurb: "existing Vision upkeep skill",
    usage: "tend an existing Vision as the work grows",
  },
  {
    name: "commit",
    blurb: "multi-pass atomic commit skill",
    usage: "multi-pass atomic git commits",
  },
  {
    name: "craft",
    blurb: "CRAFT prompt skill",
    usage: "CRAFT prompt framework",
  },
  {
    name: "clear-speak",
    blurb: "plain-language rewrite skill",
    usage: "rewrite jargon into plain language",
  },
  {
    name: "parallel-sessions",
    blurb: "parallel card sessions skill",
    usage: "run independent cards as parallel sessions",
  },
  {
    name: "fast-tests",
    blurb: "fast everyday test run skill",
    usage: "keep the everyday test run under 30 seconds",
  },
];

export const SKILL_NAMES = SHIPPED_SKILLS.map((skill) => skill.name);

export function skillFootprintLines() {
  return SHIPPED_SKILLS.map(
    ({ name, blurb }) => `  ${`skills/${name}/`.padEnd(20)}(${blurb})`,
  );
}

export function skillCommandLines() {
  return SHIPPED_SKILLS.map(
    ({ name, usage }) => `  ${`/${name}`.padEnd(22)}— ${usage}`,
  );
}
