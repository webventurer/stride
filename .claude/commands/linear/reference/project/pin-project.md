# Pin the repo to a Linear project

> **What this is**: how a command connects a repo that has no `.stride.json` to a project that already exists in Linear. To make a new project, follow [Create a Linear project](create-project.md).

1. Ask which `LINEAR_*_API_KEY` env var in `~/.env` authenticates the workspace.
2. List its projects and ask the user to choose *(auth per [how-stride-talks-to-linear.md](../shared-rules/how-stride-talks-to-linear.md))*:

   ```bash
   LINEAR_API_KEY="$LINEAR_<WORKSPACE>_API_KEY" uv run .claude/tools/linear_cli.py project list
   ```

3. Save all five fields as `.stride.json` at the repo root:

   ```json
   {
     "project": "<project-name>",
     "api_key_env": "LINEAR_<WORKSPACE>_API_KEY",
     "focus": "outcome",
     "unattended": false,
     "parallel-sessions": 3
   }
   ```

   With `api_key_env` saved, `linear_cli.py` finds the key itself. The other three are the defaults: [`focus`](../shared-rules/output-focus.md) sets how much technical detail commands show, [`unattended`](../shared-rules/unattended.md) sets whether they stop to ask, and [`parallel-sessions`](../../recovery/backfill-config-fields.md) is the most cards stride runs at once.

4. If the repo's `.gitignore` doesn't list `.stride.json`, append it.
5. Set the project's board to Manual ordering, so stride's `sortOrder` pins show from the first card. The call is safe to repeat:

   ```bash
   uv run .claude/tools/linear_cli.py project get "<project-name>"
   uv run .claude/tools/linear_cli.py set-project-view-manual <project-id>
   ```
