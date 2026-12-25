# Only a broken main promise stops a late round

Every comment that clarifies the card sends the reviewers through it again, and each round could find a smaller edge case and ask for one more. A late round ends because only a threat to the card's main promise stops it.

**A late round** is a check run again while the card's branch holds a commit not on `main` (`git log origin/main..<card-branch> --oneline` prints one), after an earlier round of the same check, start or end, gave its findings. There are three:

- The start check run again on a resumed job, after an earlier `**Card checked**` record
- The end check run again after a clarifying comment (see [When the card is the problem](card-end-check.md#when-the-card-is-the-problem))
- A fresh end check at [`/linear:finish`](../../finish.md) step 8 that follows an earlier end check

A first start check and a first end check are never late, wherever they run. A card with no "The change:" line has no late rounds.

**The stop rule comes first.** Before the reviewers start, write one sentence saying what would break the card's main promise, as `Stop rule: <sentence>`, taken from the card's "The change:" line alone, with no sign-off. Save it to `/tmp/<identifier>/stop-rule.txt`. For a card promising that exported slides keep every picture, it reads "Stop rule: a picture is lost and the check doesn't list it". Copy that line unchanged into the round's record when the record is written: the pull request's `## Card check` section, or the `**Card checked**` comment for a start check, still posted only once the check completes. The sentence isn't changed once the findings are read. The reviewers aren't given it, and read the whole card as in any round.

**Only the stop rule stops.** Check each finding against the branch as usual, then sort it:

- **A finding the stop rule names** is acted on as in any round: the code is fixed, or the card is [commented on or sent back](../cards/comment-or-send-back.md). In a start check, a `stop` it names stays a `stop`
- **An `unclear`, `uncheckable` or `contradictory` finding on a line the stop rule rests on** stops too. Such a line is a builder's-half line that promises the thing the stop rule says could break
- **Some findings stop whatever the rule says:** a check reaching outside the repo, a `done` finding from all three reviewers, and a `stale` stop for a comment that asks for a promise to be added, dropped or changed, which sends the card back. An empty verdicts file, or a reviewer that leaves no findings file, also stops as in any round
- **Every other finding is a note.** Neither the card nor the code changes for a note

A lost picture is fixed. A duplicate picture is a note.

**Where notes go.** In an end check each note that holds gets a `Note` row in the [record's table](card-end-check.md#3-record-the-result-in-the-pull-request), and one comment on the card lists them. It starts `**Late check notes**`, so [`issue check-scope`](../../start.md#3-check-the-card) and the start reviewers read it as stride's own record. Post it with `uv run .claude/tools/linear_cli.py comment create <issue-id> --body @<file>`, following [Linear card language](../cards/card-language.md). In a start check each note is a line in the check record, which is the one comment listing them.

A `Note` is a finding that is real but outside the stop rule. `Not acted on` is still a finding that turned out not to hold. A note starts no round: it clarifies nothing and changes no code, so there is nothing new to check.
