import { ok } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const strideRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const templatesRoot = ".claude/commands/linear/reference/cards/templates";
const readerLines = [
  "**Serves:**",
  "**Today:**",
  "**The problem:**",
  "**The change:**",
  "**Example:**",
];
const instructionFolders = [".claude/commands", ".claude/stride/docs", "docs"];
const cardLanguage = ".claude/commands/linear/reference/cards/card-language.md";
const startCheck =
  ".claude/commands/linear/reference/reviews/card-start-check-reviewer-instructions.md";

function read(path) {
  return readFileSync(join(strideRoot, path), "utf8");
}

function markdownFiles(folder) {
  return readdirSync(join(strideRoot, folder), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) return markdownFiles(path);
      return entry.name.endsWith(".md") ? [path] : [];
    },
  );
}

function readerHalfBrief() {
  const brief = read(startCheck);

  return brief.slice(
    brief.indexOf("## The reader's half"),
    brief.indexOf("## The seven kinds of finding"),
  );
}

describe("card halves", () => {
  for (const name of ["story", "bug", "epic"]) {
    const path = `${templatesRoot}/${name}.md`;

    it(`${name} template opens with the reader's half, five lines in order, a rule, then the builder's half`, () => {
      const template = read(path);
      const format = template.slice(template.indexOf("FORMAT:"));
      const positions = [
        "**For the reader**",
        ...readerLines,
        "\n---\n\n**For the builder**",
      ].map((marker) => format.indexOf(marker));

      ok(
        positions.every((position) => position >= 0),
        `${name}: a marker is missing`,
      );
      ok(
        positions.every(
          (position, i) => i === 0 || position > positions[i - 1],
        ),
        `${name}: markers are out of order`,
      );
    });

    it(`${name} template example shows the same two halves`, () => {
      const template = read(path);
      const example = template.slice(template.indexOf("## Example"));
      const positions = [
        "**For the reader**",
        ...readerLines,
        "\n---\n\n**For the builder**",
      ].map((marker) => example.indexOf(marker));

      ok(
        positions.every(
          (position, i) =>
            position >= 0 && (i === 0 || position > positions[i - 1]),
        ),
        `${name}: example is missing a marker or has them out of order`,
      );
    });

    it(`${name} template example keeps each reader's line to two sentences with no backticks`, () => {
      const template = read(path);
      const example = template.slice(template.indexOf("## Example"));
      const lines = example
        .split("\n\n")
        .filter((paragraph) =>
          /^\*\*(Today|The problem|The change|Example):\*\*/.test(paragraph),
        );

      ok(
        lines.length === 4,
        `${name}: expected four labelled lines, found ${lines.length}`,
      );
      for (const line of lines) {
        ok(
          (line.match(/[.!?](\s|$)/g) ?? []).length <= 2,
          `${name}: over two sentences: ${line}`,
        );
        ok(!line.includes("`"), `${name}: backticks in: ${line}`);
      }
    });

    it(`${name} template has no Where things stand section`, () => {
      ok(!read(path).includes("### Where things stand"), name);
    });
  }

  it("example Serves: lines that quote stride's own Vision match VISION.md", () => {
    const vision = read("VISION.md");
    const quoted = [
      `${templatesRoot}/epic.md`,
      "docs/reference/issue-template.md",
    ].flatMap((path) =>
      [...read(path).matchAll(/^\*\*Serves:\*\* "(.*)"$/gm)].map((match) => [
        path,
        match[1],
      ]),
    );

    ok(quoted.length >= 2, "expected an example Serves: line in each file");
    for (const [path, line] of quoted) {
      ok(
        vision.includes(`- [ ] ${line}`),
        `${path}: not in VISION.md: ${line}`,
      );
    }
  });

  it("no instruction asks a card writer for a Where things stand section", () => {
    const allowed = ["older card", "There is no"];
    const offenders = instructionFolders
      .flatMap(markdownFiles)
      .flatMap((path) =>
        read(path)
          .split("\n")
          .filter((line) => line.includes("Where things stand"))
          .filter((line) => !allowed.some((phrase) => line.includes(phrase)))
          .map((line) => `${path}: ${line.slice(0, 80)}`),
      );

    ok(offenders.length === 0, offenders.join("\n"));
  });

  it("the start-check brief names all three reader's-half stops", () => {
    const section = readerHalfBrief();

    ok(section.includes("A promise the builder's half doesn't make"));
    ok(section.includes('A "Serves:" line that doesn\'t match the Vision'));
    ok(section.includes("A line over two sentences"));
    ok(section.includes("`contradictory` stop"));
  });

  it("plan-work step 10 asks for both labels where the templates put them", () => {
    const plan = read(".claude/commands/linear/plan-work.md");
    const step = plan.slice(
      plan.indexOf("### 10. Draft the issue"),
      plan.indexOf("### 11."),
    );
    const half = step.slice(step.indexOf("**Write the reader's half**"));
    const positions = [
      "`**For the reader**` as the description's first line, above the `### Why this matters` heading",
      ...readerLines.map((line) => `"${line.replaceAll("*", "")}"`),
      "a horizontal rule, then `**For the builder**`",
    ].map((marker) => half.indexOf(marker));

    ok(
      positions.every(
        (position, i) =>
          position >= 0 && (i === 0 || position > positions[i - 1]),
      ),
      "step 10 is missing a label or has them out of place",
    );
    ok(
      half.includes("story, bug and epic drafts, cross-project ones included"),
    );
  });

  it("the start-check brief stops an unfiled draft that breaks the layout", () => {
    const section = readerHalfBrief();

    ok(section.includes("**A label missing or out of place.**"));
    ok(section.includes("**A reader's half in the old layout.**"));
    ok(section.includes("lacks any of the five labelled lines"));
    ok(section.includes("rewrites it into the five lines"));
    ok(section.includes("breaks the layout gets a `contradictory` stop too"));
  });

  it("the start-check brief's general rules don't turn a layout stop into a note", () => {
    const brief = read(startCheck);

    ok(readerHalfBrief().includes("whether or not a promise is at risk"));
    ok(brief.includes("apart from those two cases and a fault under"));
    ok(brief.includes("or for a fault under [The reader's half]"));
  });

  it("the start-check brief checks every unfiled draft, other projects' too", () => {
    const section = readerHalfBrief();

    ok(section.includes("every draft not yet filed, labelled or not"));
    ok(
      read(startCheck).includes(
        "[The reader's half](#the-readers-half) applies to it as to any draft",
      ),
    );
    ok(
      read(startCheck).includes("contradict each other, and the reader's half"),
    );
    ok(!section.includes("only on a card that opens with"));
    ok(!read(startCheck).includes('no check of its "Serves:" line'));
  });

  it("the start-check brief leaves a card already filed as it is", () => {
    ok(
      readerHalfBrief().includes(
        "gets no stop for a missing label and none of these checks",
      ),
    );
  });

  it("card language excuses only a card already filed", () => {
    const language = read(cardLanguage);

    ok(language.includes("A card already filed that doesn't open with"));
    ok(language.includes("A draft not yet filed is never excused"));
  });

  it("card language and the templates put the reader's label above the heading", () => {
    for (const path of [
      cardLanguage,
      ...["story", "bug", "epic"].map((name) => `${templatesRoot}/${name}.md`),
      "docs/reference/issue-template.md",
    ]) {
      const text = read(path);

      ok(text.includes("above the `### Why this matters` heading"), path);
      ok(!text.includes("under the `### Why this matters` heading"), path);
    }
  });

  it("every step that rewords a card rewords both halves", () => {
    for (const path of [
      ".claude/commands/linear/start.md",
      ".claude/commands/linear/reference/reviews/card-end-check.md",
      ".claude/commands/linear/reference/cards/carry-lessons.md",
      ".claude/commands/linear/reference/cards/card-language.md",
    ]) {
      ok(/both halves/.test(read(path)), path);
    }
  });
});
