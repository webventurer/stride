# Tidy-up principles

Stride's commands grow as they learn. Each fix adds a sentence, and after enough fixes a command is long, says things twice and costs more to run. A tidy-up brings it back down. These principles are the guiding light for each one. Whenever a tidy-up turns up a good solution or a new principle, add it here.

## Start by checking the command against every principle

Begin each tidy-up with this prompt, naming the command:

> Go through `internal/tidy-up/principles.md` heading by heading. For each principle, say what it finds in `<command file>`, or "nothing". Then rank the findings.

Going heading by heading means no principle is skipped. Saying "nothing" where a principle finds nothing stops the list filling up with weak findings.

## Every tidy-up

### Make the commands shorter without changing what they do

The agent does the same job after a tidy-up, having read less. Cut words, never rules. When a rule looks pointless, find out why it was added before touching it, and ask before removing it: that is a change to what the command does, not a tidy-up.

**Example.** A step gives a rule, then three paragraphs on why the rule exists. Keep the rule and one sentence of reason.

### Do one type of operation at a time

Pick one thing, such as the Vision check, and tidy it everywhere it appears before starting on anything else. Each change is then easy to read, easy to check and easy to undo.

**Example.** Tidying the Vision check in all six commands is one operation. Removing their error lists is another, and waits its turn.

### Combine steps that are nearly the same

When two steps follow the same logic, write the logic once and list only what differs.

### Shorten long prose

Say it in fewer words, one idea to a sentence. A sentence that holds several conditions is easy to misread, so turn it into a short list.

### Move a long part most runs skip to its own page

When a block of a command only matters on some runs, such as an optional mode or a rare branch, move it to its own page. Leave one line in the step that says when to open it. Every run that skips the block then reads less, even when only one command uses it.

It moves only when all three hold:

- **Most runs skip it.** A block every run needs stays, because a link then costs an extra file to open.
- **It stands on its own.** It makes sense without the steps around it.
- **It is long.** A paragraph or two stays where it is.

**Example.** Step 11 of `/linear:plan-work`, the ChatGPT review loop, runs only when the person asks for it. Its 330 words belong on their own page, so every other run skips them.

## Repeated text

### Look for three or more copies

Search for the biggest chunks that appear at least three times, and start there. Text that only looks alike stays as it is.

**Example.** The rules for the reader's half of a card were in the card language page and all three card templates. The page keeps them and the templates link to it.

### Prove each cut

Put the words being removed beside the words that stay, and check that the same reader still meets them at the moment they need them. A fact or reason found in only one copy is added to the copy that stays. With no match, there is no cut.

**Example.** All three reviewers are told not to change the branch. Each reads only their own instructions, so all three copies stay.

### Take out copies, don't reword

Removing a repeat and shortening a sentence are two different operations. The copy that stays keeps its wording, because a fact is easily lost when a sentence is rewritten to be shorter.

### Choose one of three ways to deal with it

- **Short and in several files:** keep a short copy in each, like the Vision check.
- **Long and in several files:** move it to one page and link to it, like project setup.
- **Repeated in the same file:** delete the second copy, like the error lists.

### Short and in several files: keep a short copy in each

When the shared part is only a couple of sentences, don't create a separate file for it. The agent has to open and read that file, which costs more than the lines do.

**Example.** "Read `VISION.md` from the repo root. If it's missing, stop and suggest `/vision`" stays in all six commands that need it.

### Long and in several files: move it to one page and link to it

Each file gets shorter, and a later change is made once. Keep the page about one thing, so the agent reads only what it came for. This saves most when many runs can skip the page altogether.

**Example.** Connecting a repo to a Linear project has [its own page](../../.claude/commands/linear/reference/project/pin-project.md). Three commands link to it, and almost every run skips it.

### Repeated in the same file: delete the second copy

Keep the copy that sits where the agent needs it. Before deleting the other, check each line against the steps. Move any rule that appears nowhere else into the step it belongs to.

**Example.** Step 3 of `/linear:fix` says "If no PR exists, stop — suggest `/start` first". A list of errors at the end of the file that says "No PR found → stop, suggest `/start`" adds nothing, so it goes.

### Use the flocking rules to find the shared version

Copies of the same thing are rarely identical. Put them side by side, then follow the three [flocking rules](../../.claude/stride/docs/principles/flocking.md): pick the ones most alike, find the smallest difference between them, and make the simplest change that removes it. Repeat until they match. A difference that changes what the command does stays.

### Find the best version and make it the one

When the copies differ only slightly, don't write a new one or blend them all. Choose the best of them and use it everywhere.

**Example.** Six commands check for `VISION.md`. `/linear:quick` has the best version, one short paragraph, so the other five use it. Each changes only the last few words, which say what that command uses the Vision for.
