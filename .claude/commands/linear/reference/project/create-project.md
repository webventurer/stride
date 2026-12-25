# Create a Linear project

> **What this is**: the shared flow for creating a new Linear project and pinning the repo to it. Linked from [`/linear:setup`](../../setup.md) (when a fresh repo has no `.stride.json`) and [`/linear:update-vision`](../../update-vision.md) (when the repo isn't pinned yet). Keeping it in one place means both commands reference the same procedure instead of one reaching into the other.

When creating a new Linear project for a repo, first settle which `LINEAR_*_API_KEY` variable in `~/.env` authenticates the workspace. `.stride.json` names it only from step 5 on, so steps 2 to 4 pass it themselves.

1. Ask for the project name (default: the repo directory name).
2. Resolve the Linear team:

   ```bash
   LINEAR_API_KEY="$LINEAR_<WORKSPACE>_API_KEY" uv run .claude/tools/linear_cli.py team list
   ```

   - One team → use its `key` (e.g. `WB`).
   - Several → ask which to use.
   - None → stop; there's no team to create a project on.
3. Create the project, seeding the subtitle from `VISION.md`'s tagline — its opening blockquote, the `>` line under the H1 (the short `description` field; the full Vision goes into `content` next). Omit `--description` when there's no `VISION.md` or it has no opening blockquote:

   ```bash
   LINEAR_API_KEY="$LINEAR_<WORKSPACE>_API_KEY" uv run .claude/tools/linear_cli.py project create \
     -t <TEAM-KEY> \
     --name "<project-name>" \
     --description "<tagline>"
   ```

   The project's board starts on **Manual** ordering, so stride's `sortOrder` pins show from the first card. Capture the project `id` and URL from the JSON response. If the create fails (for example the user lacks permission to create projects on the team), surface the error and stop — don't retry silently, and don't write `.stride.json` for a project that wasn't created.
4. If `VISION.md` exists at the repo root, seed it into the project `content`:

   ```bash
   LINEAR_API_KEY="$LINEAR_<WORKSPACE>_API_KEY" uv run .claude/tools/linear_cli.py update-project-content <project-id> --content @VISION.md
   ```

   `--content @VISION.md` reads the file directly — markdown newlines and special characters never touch the shell ([why](../shared-rules/how-stride-talks-to-linear.md)).
5. Write `.stride.json` for the new project and check `.gitignore`, as steps 3 and 4 of [pin the repo to a project](pin-project.md) set out.
