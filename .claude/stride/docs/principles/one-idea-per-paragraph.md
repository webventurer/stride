# Give each key idea its own paragraph (one idea per paragraph)

> Break a block of text apart where a new idea starts, so each paragraph says one thing.

A paragraph holds one idea: the point, with the reason or example that supports it. Readers skim by paragraph, reading the first line of each to find the one they need, so a block that carries five ideas hides four of them. This holds wherever people read prose: docs, cards, commit bodies, and the comments and descriptions inside code. A reader can find, skip or change one idea without reading the others.

## The test

Before writing a paragraph, or when reviewing one, ask: **can you say what this paragraph is about in a few words, without "and"?**

- If you can, keep it.
- If you need "and" to join two ideas, split where the second one starts.
- If it lists several facts of the same kind, such as what each key does, make it a list.

## Worked example: a viewer's description

A media viewer's component opens with a description of what it does. The author writes it as one paragraph, because it all describes the one viewer and reads well from start to finish.

```text
# Before: five ideas in one block
The viewer shows a video or picture in a popup over the page. The page passes in what to show, where to fetch it from, its own buttons and its own keys. It shows the item's length, size and frame rate, and loads the next item before swapping to it. Space plays and pauses, J and L step back and forward, ← and → jump 5 seconds, and Esc, Close or a click outside closes it. The page's own keys do nothing while a text box has the cursor, and with ⌘ or Ctrl held every key goes to the browser.

# After: one idea in each paragraph, and the keys as a list
The viewer shows a video or picture in a popup over the page.

The page passes in what to show, where to fetch it from, its own buttons and its own keys.

It shows the item's length, size and frame rate, and loads the next item before swapping to it.

Keys:
- Space plays and pauses
- J and L step back and forward
- ← and → jump 5 seconds
- Esc, Close or a click outside closes it

The page's own keys do nothing while a text box has the cursor. With ⌘ or Ctrl held, every key goes to the browser.
```

The words are almost the same. A reader looking for what Esc does finds it in the key list without reading what the page passes in. When a key changes, one line changes, and the diff shows only that line.

## Where it stops

<mark>One idea per paragraph does not mean one sentence per paragraph.</mark> An idea often needs its reason and an example beside it, and splitting those apart leaves fragments the reader has to join back up. A paragraph that holds one idea in six sentences is fine; short is a result of the split, not the aim.

## Related

- [Put one thing in each file](one-thing-per-file.md): the same idea for code, where a file holds one thing.
- [Give each piece of code one reason to change](single-responsibility-principle.md): the same "and" test, applied to a function.

## Source

No longer source exists; written fresh for the pack, worked example included.
