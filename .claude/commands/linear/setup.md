---
description: Provision a Linear team's workflow states and type labels for stride.
---

# Provision Linear workflow states

Make a Linear team's board match the workflow states stride needs ([`linear_statuses.json`](linear_statuses.json)) — so `/linear:start` / `/linear:finish` transitions land instead of silently no-opping on a missing or misnamed column. It also provisions the type labels stride tags cards with ([`linear_labels.json`](linear_labels.json)), so a card's shape shows on the board. When the repo isn't yet pinned to a Linear project, setup also offers to create one and write `.stride.json` (step 7) — so a fresh repo reaches a working board in a single command.

Read [unattended mode](reference/shared-rules/unattended.md) when `.stride.json` exists.
Setup never guesses a workspace, team, or destructive board change; unattended
mode stops on those choices instead of answering them.

<mark>**Card-aware, and that's the safety model.** An *empty* team (no issues) is set up authoritatively — create the canonical states, archive non-canonical ones, order them to match. A team that *already holds issues* is **never touched**; setup only reports what the board should be and asks the human to adjust it.</mark> A live board is the human's to change, not a script's.

Two Linear constraints worth knowing:

- **Reserved states** (`duplicate`, `triage` types) can't be created or repositioned via the API — Linear pins them. Setup leaves them where they are; everything else is ordered around them.
- **Board state is per-team**, not per-workspace — a workspace can hold several teams, so setup always targets one team deliberately (step 2).

## Steps

### 1. Pick the workspace

Discover the configured workspaces — see [Workspaces and teams → Find configured workspaces](reference/project/workspaces-and-teams.md#find-configured-workspaces). Provisioning targets **one**: if exactly one is set, use it. If several exist, interactive mode asks which workspace to use; unattended mode lists them and stops rather than guessing.

### 2. Pick the team

Provisioning writes to **one** team's board. List the workspace's teams — see [Workspaces and teams → List a workspace's teams](reference/project/workspaces-and-teams.md#list-a-workspaces-teams). If exactly one team exists, use its key. If several, interactive mode asks which team to target; unattended mode lists them and stops. <mark>**Never assume the first.**</mark> Capture the chosen team **key** (e.g. `WB`) for the `--team` flag below.

### 3. Provision (card-aware)

Run *(auth per [reference/shared-rules/how-stride-talks-to-linear.md](reference/shared-rules/how-stride-talks-to-linear.md))*:

```bash
LINEAR_API_KEY="$LINEAR_<WORKSPACE>_API_KEY" uv run .claude/tools/linear_cli.py provision-states --team <TEAM-KEY>
```

The tool checks whether the team holds any issues and branches:

- **Empty team → `{"mode": "provisioned", "created", "deleted", "reordered", "in_sync"}`.** It created any missing canonical states, archived non-canonical ones, and ordered them to the JSON sequence. Safe — no in-progress work to orphan. (Reserved states like `Duplicate` stay where Linear pins them.)
- **Team with cards → `{"mode": "advise", "canonical_order", "board_order", "missing", "extra", "ordered"}`.** <mark>**Nothing was changed.**</mark> Show the user the canonical order vs the board's current order and any missing/extra columns, then ask them to adjust the board in Linear's UI — the API won't reorder a team that holds work.

### 4. Provision type labels

Run *(auth per [reference/shared-rules/how-stride-talks-to-linear.md](reference/shared-rules/how-stride-talks-to-linear.md))*:

```bash
LINEAR_API_KEY="$LINEAR_<WORKSPACE>_API_KEY" uv run .claude/tools/linear_cli.py provision-labels
```

Type labels are created at **workspace scope**, so every team inherits them and provisioning is once per workspace, not per team — no `--team` flag. Unlike states, creating a label is non-destructive — it adds a tag, never reorders or archives existing work — so this runs the same way whether or not any team holds cards: it creates any declared type label ([`linear_labels.json`](linear_labels.json) — Bug, Epic, Story) the workspace is missing and leaves the rest untouched. There's no advise mode.

- **`{"created": [...], "in_sync": false}`** — created the listed labels.
- **`{"created": [], "in_sync": true}`** — every declared label already exists; nothing changed.
- **Fails with `duplicate label name`** — an older install still carries a same-named **team-scoped** label, which blocks the workspace one. Point the user at the recovery runbook [recovery/team-to-workspace-labels.md](recovery/team-to-workspace-labels.md), which migrates team-scoped type labels to workspace scope.

These are the labels stride applies at card creation (`/linear:plan-work`, `/linear:quick`, the epic flow) so a card's type is visible on the board.

### 5. Seed a sample card (empty teams only)

A freshly provisioned board has no issues, so Linear renders a blank screen. **If `mode` was `provisioned`**, create one sample card so the columns are visible:

Before writing the sample card's title and description, read [Linear card
language](reference/cards/card-language.md).

```bash
LINEAR_API_KEY="$LINEAR_<WORKSPACE>_API_KEY" uv run .claude/tools/linear_cli.py issue create -t <TEAM-KEY> --state Backlog \
  --title "Sample card — so the board shows its columns" \
  --description "Placeholder so the board renders. Safe to delete."
```

Skip this when `mode` was `advise` — that team already has cards.

### 6. Tell the user the board-view toggles (UI only)

Applies to either path. These *team* board-view toggles aren't on the team API (`TeamUpdateInput` has no field for them), so the user sets them **once in Linear's UI**:

- **Default the team to the Board view** — otherwise it opens as a list.
- **Enable "Show empty groups"** in the board's display settings — otherwise columns with no cards stay hidden, so a freshly provisioned board still looks half-empty until each column has an issue.

Surface this as a closing note; setup can't do it for them.

*Project* board ordering is a separate, settable concern: the pinned project's board is set to Manual ordering — by `project create` for a new project, and by step 7 for one the repo is already pinned to. The epic path sets it again via `set-project-view-manual`, in case the view was changed by hand — see [reference/cards/epic-planning.md](reference/cards/epic-planning.md). That's project-scoped, not a team toggle.

### 7. Pin the repo to a Linear project

Provisioning readies a *team's* board; a repo also needs to know *which project* its `/linear:*` issues belong to — that binding is `.stride.json` at the repo root. Setup offers to create it when missing, so a fresh repo reaches a working board in one command.

First, migrate any legacy `.linear_project` pin — safe to run always (a no-op when there's no legacy file):

```bash
uv run .claude/tools/linear_cli.py migrate-legacy-config
```

A migrated repo reads as **already pinned** in the check below, so setup won't create a duplicate project; append `.stride.json` to `.gitignore` if it isn't already listed. What the migration does, and how to recover a malformed legacy file: [recovery/legacy-config-to-stride-json.md](recovery/legacy-config-to-stride-json.md).

Then materialise any missing config defaults. Each command is a no-op when the
file is missing or its field already exists:

```bash
uv run .claude/tools/linear_cli.py backfill-focus
uv run .claude/tools/linear_cli.py backfill-unattended
uv run .claude/tools/linear_cli.py backfill-parallel-sessions
```

Setup is the single place config defaults are *authored* — no delivery command rewrites config as a side effect of shipping work. [`/linear:check`](check.md) may repair a config that predates a field, through these same idempotent commands, because it is where a user goes to ask whether the setup is sound. `focus` falls back to `outcome`; `unattended` falls back to `false`; `parallel-sessions` falls back to `3`. What the backfills write, the no-clobber rule, and how to recover a malformed config: [recovery/backfill-config-fields.md](recovery/backfill-config-fields.md).

Then check for `.stride.json` at the repo root:

- **Present** → the repo is pinned (already, or just migrated), and its config defaults are materialised. Set the pinned project's board to Manual ordering, so stride's `sortOrder` pins show from the first card — resolve its id with `project get`, then:

  ```bash
  uv run .claude/tools/linear_cli.py project get "<project from .stride.json>"
  uv run .claude/tools/linear_cli.py set-project-view-manual <project-id>
  ```

  The call is idempotent, so re-running setup is safe. Setup never re-creates a project.
- **Missing** → the repo is genuinely unpinned. Ask whether to create a Linear project for this repo now. If the user declines, skip. If they accept, follow [Create a Linear project](reference/project/create-project.md), using the chosen team from step 2 — it creates the project, seeds `VISION.md` when present, writes `.stride.json` (`project`, `api_key_env`, `focus`, `unattended` and `parallel-sessions`), and updates `.gitignore`.

### 8. Summary

- **provisioned**: report created / archived / reordered, plus that a sample card was seeded. If `in_sync` was already `true` and nothing changed, say "Already in sync — no changes."

  | Team | Created | Archived | Reordered |
  |:-----|:--------|:---------|:----------|
  | ENG (Engineering) | — | In Progress | 8 states ordered |

- **labels**: report which type labels were created, or that they were already in sync.

  | Team | Labels created |
  |:-----|:---------------|
  | ENG (Engineering) | Bug, Epic, Story |

- **advise**: state plainly that nothing was changed (the team has cards), then show the target order and what to fix:

  ```
  OPS (Operations) has issues — left untouched.
  Canonical order: Backburner, Backlog, Todo, Doing, In Review, Waiting, Done, Canceled, Duplicate
  Board order:     Backburner, Backlog, Todo, Doing, Done, Canceled, Duplicate, In Review, Waiting
  Fix: drag "In Review" and "Waiting" before "Done" in Linear's board settings.
  ```

- **project**: if a project was created, report its name and URL, and that `.stride.json` was pinned (and added to `.gitignore` when it wasn't already listed). If a legacy `.linear_project` was **migrated**, report the existing project it reused and that `.linear_project` was replaced by `.stride.json` — no new project created. If `.stride.json` was already present, report only that the project's board is set to Manual ordering.

Re-running is always safe: an empty team converges to in-sync; a populated team is only ever reported on; an already-pinned (or legacy-pinned) repo skips project creation.
