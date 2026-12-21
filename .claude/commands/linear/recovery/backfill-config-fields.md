# Recover: backfill a missing field into `.stride.json`

> **What this is**: the recovery guide for a `.stride.json` written before Stride added the `focus`, `unattended` or `parallel-sessions` field. `/linear:setup` runs these backfills automatically, so use this guide only when adding a field outside setup or recovering from an error.
>
> **Why it is safe to run any time**: each backfill adds its one field only when the field is missing. It does nothing when `.stride.json` is absent, never replaces a value already there and never contacts Linear.

## 1. Run the backfill for the missing field

| Field | What it sets | Command | Adds |
|:------|:-------------|:--------|:-----|
| `focus` | The output abstraction the `/linear:*` commands use, `outcome` or `technical` | `uv run .claude/tools/linear_cli.py backfill-focus` | `"outcome"`: recommendations lead with the action and one-line reason, not the implementation |
| `unattended` | Whether commands stop to ask | `uv run .claude/tools/linear_cli.py backfill-unattended` | `false`: this keeps Stride in interactive mode |
| `parallel-sessions` | The most cards Stride runs at once | `uv run .claude/tools/linear_cli.py backfill-parallel-sessions` | `3` |

The command:

- Reads `.stride.json`. If the file is missing, it returns an empty `{}` and changes nothing.
- Adds the field when it is missing.
- Keeps any value already there, even an invalid one.
- Returns the resulting config as JSON.

Commands that read a field fall back to its default when it is missing. They never rewrite `.stride.json` as a side effect of shipping work.

## 2. If the `parallel-sessions` value is refused

A whole number of 1 or more is valid; `1` means one card at a time. Any other value, such as `0`, `-2`, `"three"`, `2.5`, `true` or `null`, is refused when the field is read, with a message naming the field:

```
.stride.json "parallel-sessions" must be a whole number of 1 or more, not 0.
```

The backfill doesn't change a refused value. Edit `.stride.json` to a whole number of 1 or more, or delete the field and run the backfill again to get `3`.

## 3. If the config contains invalid JSON

The backfill stops without changing the file, so nothing is lost, and reports:

```
.stride.json contains invalid JSON — fix it or delete it and re-run /linear:setup.
```

Recover in either of these ways:

- **Fix and retry** — repair the JSON (a trailing comma or unquoted key is the usual culprit), then run the backfill again.
- **Start fresh** — delete `.stride.json` and run `/linear:setup`, which writes a new file with all three fields already set.

## 4. Verify the field

```bash
cat .stride.json
```

The backfill is complete when the field is present and holds its default or the value you already had.
