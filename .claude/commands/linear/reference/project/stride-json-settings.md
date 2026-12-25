# `.stride.json` settings

```json
{
  "project": "Stride >>>",
  "api_key_env": "LINEAR_WEBVENTURER_API_KEY",
  "focus": "outcome",
  "unattended": false,
  "parallel-sessions": 3
}
```

- `project` — the Linear project name.
- `api_key_env` — names the env var in `~/.env` that holds the workspace API key. When set, `linear_cli.py` reads the bearer token from that env var automatically, so per-call `LINEAR_API_KEY=$LINEAR_<X>_API_KEY` wraps aren't needed. Workspace-iterating commands (`/linear:check`, `/linear:setup`, `/linear:list-projects`) still use the explicit wrap since they target multiple workspaces.
- `focus` — controls the abstraction level of command output. `"outcome"` (the materialised default) — commands answer "what shipped, what's different for the user, how have we moved forward?"; `"technical"` — full implementation narrative, decisions, and the torch. `/linear:setup` writes the field into every `.stride.json`, so it's always present after setup; a config that predates the field still reads as `"outcome"` until the next setup run materialises it.
- `unattended` — controls routine command pauses. `false` keeps interactive review and approval prompts; `true` follows [unattended mode](../shared-rules/unattended.md). A missing field reads as `false` until `/linear:setup` materialises it.
- `parallel-sessions` — the most cards stride runs at once, a whole number of 1 or more; `1` means one card at a time. A missing field reads as `3` until `/linear:setup` materialises it; any other value is refused with a message naming the field.

Override the resolved token per-call with `LINEAR_API_KEY=<token>`.
