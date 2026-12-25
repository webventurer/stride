# .claude/tools/

Small, vendored Python utilities that live alongside the repo. Each
file stands on its own — no package, no install, no dependency graph
beyond `requests` / `click`.

## Linear: `linear.py` (library) + `linear_cli.py` (CLI)

Stride's Linear client is split across two files:

- **`linear.py`** — the library. Talks Linear's GraphQL API directly via `requests`. All typed helpers, custom queries, and resolvers live here. Import-only.
- **`linear_cli.py`** — the CLI front-end. Click commands that wrap the library, used by every `/linear:*` slash command.

### Requirements

- **Python 3.11+**, **`click`**, **`requests`**, **`python-dotenv`** — auto-installed by `uv run` via the PEP 723 header; no `pip install`.
- **`LINEAR_API_KEY`** in the environment, or `api_key_env` named in `.stride.json`. `linear.py` loads `~/.env` on import, so a key kept there is found without exporting it first; anything already set in the environment wins over the file.

### What `linear.py` provides

**Issue queries** (return a list of node dicts, holding the fields in `NODE_FIELDS`):

- `search_by_project(project, text)` — text search within a project.
- `list_by_project_state(project, state, since=None)` — issues in a project in one state; `since` is an ISO8601 duration/datetime (e.g. `-P1W`) filtering on `completedAt`, so it only finds finished cards.
- `list_by_parent(parent_id)` — sub-issues of a parent (`parent_id` is the parent UUID).

**Milestones**:

- `list_milestones(project_id)` — returns `{id, name}` per milestone.
- `milestone_open_issues(milestone_id)` — non-Done (`backlog`/`unstarted`/`started`) issues in a milestone.
- `create_milestone(project_id, name, target_date=None)` — returns `{id, name}`; `target_date` is a `TimelessDate` (`YYYY-MM-DD`).
- `update_milestone_description(milestone_id, description)` — returns the success bool.

**Board order**:

- `min_backlog_sort_order(project_id)` — lowest Backlog `sortOrder`, or `None` if empty. Lower = higher on the board.
- `set_sort_order(issue_id, sort_order)` — returns the success bool.

**Workflow states** (`/linear:check`, `/linear:setup`):

- `state_drift(team_key=None)` — names declared in `linear_statuses.json` but missing from the team's board.
- `provision_states(team_key=None)` — on an empty team, creates/orders/archives states to match the JSON; on a populated team, returns an advisory report.

**Read helpers**:

- `get_issue(api_key, identifier)`, `get_project(api_key, identifier)`, `whoami(api_key)`.
- `list_teams(api_key)`, `get_team(api_key, key)`, `list_team_states(api_key, team_key)`.
- `list_comments(api_key, issue_id)`.

**Write helpers**: `create_issue` (returns the full issue object, accepts `parent_id`, `priority`, `project_milestone_id`, etc.), `update_issue` (accepts `parent_id`), `create_comment`, `create_attachment`, `archive_issue` (returns the success bool), `create_project`, `update_project`.

**Resolvers** (name → UUID lookups used by the CLI):

- `resolve_project_id(api_key, name_or_id)` — round-trips UUIDs unchanged; resolves names via one query.
- `resolve_state_for_issue(api_key, identifier, state_name)` — returns `(issue_uuid, state_id)` in a single round-trip.
- `resolve_workspace_labels(api_key, names)` — translates workspace label names → UUIDs.

`LinearError` is raised on HTTP, network, or GraphQL errors.

### `linear_cli.py` subcommands

Every command outputs JSON. Slash commands parse JSON; ad-hoc terminal use pipes through `| jq`.

**Issues**: `issue get <id>` · `issue create -t <team> --title ... [--project <name>] [--state <name>] [--priority N] [--labels a,b] [--parent <id>]` · `issue update <id> [--state <name>] [--parent <id>] [--title] [--description] [--labels] [--priority]` · `issue attach <id> --url <url> [--title <t>]` · `issue archive <id>`

**Comments**: `comment list <id>` · `comment create <id> --body <text>`

**Card checks**: `issue record-check <id> --read-at <time> --checked @<issue-get-json> [--findings <text>]` posts the record a card check leaves on its card, naming the wording in that file · `issue check-scope <id>` says how much the next start check has to look at: `full`, `changes` or `none`, counting neither a check record nor a `**Late check notes**` comment as a change. Both live in `card_check_record.py`. `issue wording <id>` prints the card as the checks read it: title, description, then each comment that clarifies it. Lives in `card_comments.py`.

**Revising a card**: `issue can-revise <id>` says whether `/linear:plan-work` may revise a card, and why not when it may not · `issue revise <id> --title <text> --description <text>` saves the revision, refusing a card that has left Backlog, Backburner and Todo or belongs to another project. Both use `card_revision.py`.

**Lessons**: `cards-to-come <merged-id> --project <name> [--batch <id> ...]` lists the cards that can hear a merged card's lessons: the batch's cards in Doing or In Review, Todo, and the epic's Backlog and Backburner cards. Lives in `cards_to_come.py`.

**Teams**: `team list` · `team state -t <team>`

**Projects**: `project list` · `project create -t <team> --name <name> [--description <subtitle>] [--content <body>]` (board starts on Manual ordering) · `project get <name-or-id>` (accepts either) · `project update <id> --description "..."`

**Labels**: `label list`

**Viewer**: `whoami`

Plus the stride-specific flat commands: `search-by-project`, `list-by-project-state`, `list-by-project-state-type`, `list-by-parent`, `list-milestones`, `milestone-open-issues`, `create-milestone`, `update-milestone-description`, `get-project-content`, `update-project-content`, `min-backlog-sort-order`, `set-sort-order`, `state-drift`, `provision-states`.

### Usage

```bash
LINEAR_API_KEY=$LINEAR_ACME_API_KEY \
  uv run .claude/tools/linear_cli.py search-by-project --project "Stride >>>" --text "epic"
LINEAR_API_KEY=$LINEAR_ACME_API_KEY \
  uv run .claude/tools/linear_cli.py issue get WB-123
LINEAR_API_KEY=$LINEAR_ACME_API_KEY \
  uv run .claude/tools/linear_cli.py project get "Stride >>>"
LINEAR_API_KEY=$LINEAR_ACME_API_KEY \
  uv run .claude/tools/linear_cli.py list-milestones <project-uuid>
LINEAR_API_KEY=$LINEAR_ACME_API_KEY \
  uv run .claude/tools/linear_cli.py min-backlog-sort-order <project-uuid>
LINEAR_API_KEY=$LINEAR_ACME_API_KEY \
  uv run .claude/tools/linear_cli.py set-sort-order <issue-uuid> --sort-order -120550
```

Workspace-iterating commands (`/linear:check`, `/linear:setup`,
`/linear:list-projects`) wrap each call with
`LINEAR_API_KEY=$LINEAR_<WORKSPACE>_API_KEY` to target a specific
workspace.

### Tests

All tests are pure-function or `requests.post`-mocked — they run
without network access:

```bash
pnpm test:py
```

## `openrouter_cli.py`

Tiny OpenRouter CLI used by the `chorus` / plan-work feedback loops.
Not part of the Linear client — just shares the same `.claude/tools/` home.

## `stride_port.py`

Prints the next free TCP port from a base (default 5000) — for parallel
worktree streams whose dev servers would otherwise collide on the same
default port. Splice it into any run command:

```bash
flask run --port "$(uv run .claude/tools/stride_port.py)"
uv run .claude/tools/stride_port.py 8000   # honours a base; scans upward
```

Probes upward from the base (100 ports) and errors if none is free.

`--run` adds an interactive launcher for people who'd rather not remember
the shell-substitution: it asks which framework you're running (Flask,
Vite/Node, Django, Rails, http.server, or a custom command), finds a free
port, and starts it.

```bash
uv run .claude/tools/stride_port.py --run
```
