# How stride talks to Linear

Stride's `/linear:*` skills call `linear_cli.py` (in `.claude/tools/`) — a vendored Python client that talks Linear's GraphQL API directly via `requests`. No external CLI install.

Project-scoped commands read the bearer token from `.stride.json`'s `api_key_env` field automatically — no per-call wrap. Workspace-iterating commands (`/linear:check`, `/linear:setup`, `/linear:list-projects`) wrap each call explicitly with the workspace's env var:

```bash
LINEAR_API_KEY=$LINEAR_<WORKSPACE>_API_KEY uv run .claude/tools/linear_cli.py <verb> ...
```

Substitute `<WORKSPACE>` with the workspace name you're driving against (e.g. `LINEAR_ORG1_API_KEY`). The per-workspace variables live in `~/.env` per [connect-to-linear.md](../project/connect-to-linear.md). One stride install can drive multiple Linear workspaces — the env-var-per-workspace pattern is how you switch between them per invocation.

**JSON for agents:** `linear_cli.py` always outputs JSON, so the agent can parse with `jq` without a flag.

**Building bodies — multi-line goes through a file, never an inline heredoc.** PR and issue bodies routinely contain backticks, `$`, apostrophes, and `<placeholder>` brackets — exactly the characters that break an inline `--body "$(cat <<'EOF' … EOF)"`. The rule: **any multi-line or free-form body is written to a file and passed by path; only short single-line fields (a PR title, a project subtitle) stay inline.**

- **`gh`** — `gh pr create --body-file <path>` / `gh pr comment --body-file <path>`
- **`linear_cli.py`** — the body-bearing options accept `@<path>` to read a file or `-` to read stdin, alongside plain inline text: `issue create --description`, `comment create --body`, and `update-project-content --content`. Where the source is already a file, point straight at it: `update-project-content --content @VISION.md`.

The file content is never tokenised by the shell, so quoting can't trip the call.

**Why a vendored client, not MCP:** MCP loads ~60k tokens of schema before the agent reasons; the vendored client loads zero. Plus stride owns the auth path end-to-end — no second protocol to configure.

**The Linear MCP is denied, not just unused.** A user's global [claude.ai](https://claude.ai) connection can put the Linear MCP (`mcp__claude_ai_Linear__*`) in the session even though stride's `.mcp.json` never declares it — and an agent can then silently reach for it instead of `linear_cli.py`. So `.claude/settings.json` lists `mcp__claude_ai_Linear__*` in `permissions.deny`: the harness blocks every Linear MCP call before it runs, leaving the vendored CLI as the only path. The deny is Linear-scoped — other MCP servers (Gmail, Calendar, Drive, `context7`, `pencil`) stay usable — and as a bonus it drops the MCP's schema from context entirely. The guard travels with the install: `bin/install.mjs` merges the same `mcp__claude_ai_Linear__*` deny into a consumer's `.claude/settings.local.json` alongside the hooks, so every repo that adopts stride blocks the MCP the same way — not just stride's own dev tree.
