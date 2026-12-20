# Tidy-up principles

Stride's commands grow as they learn. Each fix adds a sentence, and after enough fixes a command is long, says things twice and costs more to run. A tidy-up brings it back down. These principles are the guiding light for each one. Whenever a tidy-up turns up a good solution or a new principle, add it here.

## 1. Make the commands shorter without changing what they do

The agent does the same job after a tidy-up, having read less. Cut words, never rules. When a rule looks pointless, find out why it was added before touching it, and ask before removing it: that is a change to what the command does, not a tidy-up.

**Example.** A step gives a rule, then three paragraphs on why the rule exists. Keep the rule and one sentence of reason.

## 2. Say it once, and link to it from everywhere else

Extract anything used in two or more places. Write it in one place and link to it from the others. Each file gets shorter, and a later change is made once.

**Example.** `/linear:finish` says to run `/linear:update-vision`, then spells out most of that command's steps again. Keep the steps in `/linear:update-vision` and link to them.

## 3. Keep a small idea where it is

When the shared part is only a couple of sentences, repeat it in each place. Don't create a separate file for two lines: the agent has to open and read another file, which costs more than the lines do. Extract only what is long enough to need its own page, and keep that page about one thing.

**Example.** "Read `VISION.md` from the repo root. If it's missing, stop and suggest `/vision`" stays in all six commands that need it.

## 4. Combine steps that are nearly the same

When two steps follow the same logic, write the logic once and list only what differs.

**Example.** `/linear:plan-work` asks "story or epic?" and then "feature or bug?" Both look for signals, ask the person when they find some, and carry on when they don't. One step can do both.

## 5. Shorten long prose

Say it in fewer words, one idea to a sentence. A sentence that holds several conditions is easy to misread, so turn it into a short list.

## 6. Do one type of operation at a time

Pick one thing, such as the Vision check, and tidy it everywhere it appears before starting on anything else. Each change is then easy to read, easy to check and easy to undo.

**Example.** Tidying the Vision check in all six commands is one operation. Shortening their error lists is another, and waits its turn.

## 7. Use the flocking rules to find the shared version

Copies of the same thing are rarely identical. Put them side by side, then follow the three [flocking rules](../../.claude/stride/docs/principles/flocking.md): pick the ones most alike, find the smallest difference between them, and make the simplest change that removes it. Repeat until they match. A difference that changes what the command does stays.

## 8. Find the best version and make it the one

When the copies differ only slightly, don't write a new one or blend them all. Choose the best of them, use it everywhere, and link to it when it is long enough to need its own page.

**Example.** Six commands check for `VISION.md`. `/linear:quick` has the best version, one short paragraph, so the other five use it. Each changes only the last few words, which say what that command uses the Vision for.
