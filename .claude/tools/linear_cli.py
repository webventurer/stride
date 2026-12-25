#!/usr/bin/env python3
# /// script
# requires-python = ">=3.11"
# dependencies = ["click", "python-dotenv", "requests"]
# ///
"""CLI front-end for the Linear GraphQL client in `linear.py`.

Every command outputs JSON, and a failure as one line on stderr. stride's slash commands parse JSON; ad-hoc
terminal use pipes through `| jq`. The library lives in `linear.py`;
this file is click wiring + a handful of name → UUID resolvers.

    LINEAR_API_KEY=$LINEAR_<WORKSPACE>_API_KEY \\
        uv run .claude/tools/linear_cli.py search-by-project \\
        --project "<project>" --text "<terms>"
"""

import json
import sys
from pathlib import Path

import click

sys.path.insert(0, str(Path(__file__).parent))

from card_check_record import (  # noqa: E402
    check_scope,
    main_commits_since,
    record_body,
)
from card_comments import card_wording, comments_text  # noqa: E402
from card_revision import revision_refusal  # noqa: E402
from cards_to_come import cards_to_come, epic_id  # noqa: E402
from hand_work import files_in_hand, main_folder  # noqa: E402
from legacy import (  # noqa: E402
    backfill_focus,
    backfill_parallel_sessions,
    backfill_unattended,
    migrate_from_legacy,
)
from linear import (  # noqa: E402
    LinearError,
    add_blocker,
    archive_issue,
    bearer_token,
    create_attachment,
    create_comment,
    create_issue,
    create_milestone,
    create_project,
    get_description_changed_at,
    get_issue,
    get_issue_blockers,
    get_project,
    get_team,
    label_drift,
    list_by_parent,
    list_by_project_state,
    list_by_project_state_type,
    list_comments,
    list_milestones,
    list_projects,
    list_team_states,
    list_teams,
    list_todo_cards,
    looks_like_uuid,
    milestone_open_issues,
    min_backlog_sort_order,
    parallel_session_limit,
    project_config,
    project_content,
    provision_labels,
    provision_states,
    read_text_arg,
    remove_blocker,
    resolve_project_id,
    resolve_state_for_issue,
    resolve_workspace_labels,
    rewrite_template,
    screenshot_tool,
    search_by_project,
    set_project_view_manual,
    set_sort_order,
    state_drift,
    update_issue,
    update_milestone_description,
    update_project,
    update_project_content,
    waits_on_answer,
    whoami,
    workspace_labels,
    write_todo_order,
)
from start_choice import (  # noqa: E402
    MAIN_BRANCH,
    branch_card_ids,
    start_choice,
)
from todo_batch import cards_of_epic, considered_cards  # noqa: E402
from todo_order import (  # noqa: E402
    cards_in_work_order,
    epic_cards,
    new_sort_orders,
)


class LinearGroup(click.Group):
    """The commands, with any Linear failure reported in one line."""

    def invoke(self, ctx: click.Context):
        try:
            return super().invoke(ctx)
        except LinearError as error:
            raise click.ClickException(str(error)) from error


@click.group(cls=LinearGroup)
def cli():
    """Linear GraphQL client + the operations the /linear:* skills need."""


# ---- Flat commands: ops the existing /linear:* skills already use ----


@cli.command("search-by-project")
@click.option("--project", required=True)
@click.option("--text", required=True)
def search_by_project_cmd(project: str, text: str):
    echo_json(search_by_project(project, text))


@cli.command("list-by-project-state")
@click.option("--project", required=True)
@click.option("--state", required=True)
@click.option(
    "--since", default=None, help="ISO8601 duration/datetime, e.g. -P1W"
)
def list_by_project_state_cmd(project: str, state: str, since: str):
    echo_json(list_by_project_state(project, state, since))


@cli.command("list-by-project-state-type")
@click.option("--project", required=True)
@click.option(
    "--type",
    "state_type",
    required=True,
    help="State type: started, unstarted, backlog, completed, canceled",
)
def list_by_project_state_type_cmd(project: str, state_type: str):
    echo_json(list_by_project_state_type(project, state_type))


@cli.command("list-by-parent")
@click.argument("parent_id")
def list_by_parent_cmd(parent_id: str):
    echo_json(list_by_parent(parent_id))


@cli.command("list-milestones")
@click.argument("project_id")
def list_milestones_cmd(project_id: str):
    echo_json(list_milestones(project_id))


@cli.command("milestone-open-issues")
@click.argument("milestone_id")
def milestone_open_issues_cmd(milestone_id: str):
    echo_json(milestone_open_issues(milestone_id))


@cli.command("create-milestone")
@click.option("--project", "project_id", required=True)
@click.option("--name", required=True)
@click.option(
    "--target-date", default=None, help="TimelessDate, e.g. 2026-12-31"
)
def create_milestone_cmd(project_id: str, name: str, target_date: str):
    echo_json(create_milestone(project_id, name, target_date))


@cli.command("update-milestone-description")
@click.argument("milestone_id")
@click.option("--description", required=True)
def update_milestone_description_cmd(milestone_id: str, description: str):
    echo_json(update_milestone_description(milestone_id, description))


@cli.command("get-project-content")
@click.argument("project_id")
def get_project_content_cmd(project_id: str):
    click.echo(project_content(project_id) or "")


@cli.command("update-project-content")
@click.argument("project_id")
@click.option(
    "--content",
    required=True,
    help="Inline text, @path to read a file, or - to read stdin",
)
def update_project_content_cmd(project_id: str, content: str):
    echo_json(update_project_content(project_id, read_text_arg(content)))


@cli.command("min-backlog-sort-order")
@click.argument("project_id")
def min_backlog_sort_order_cmd(project_id: str):
    echo_json(min_backlog_sort_order(project_id))


@cli.command("set-sort-order")
@click.argument("issue_id")
@click.option("--sort-order", type=float, required=True)
def set_sort_order_cmd(issue_id: str, sort_order: float):
    echo_json(set_sort_order(issue_id, sort_order))


@cli.command("order-todo")
@click.option("--project", required=True)
@click.option("--dry-run", is_flag=True, help="Print the order only")
def order_todo_cmd(project: str, dry_run: bool):
    cards = list_todo_cards(project)
    ordered = cards_in_work_order(cards)
    orders = new_sort_orders(ordered, epic_cards(cards))
    if not dry_run:
        write_todo_order(project, ordered, orders)
    echo_json([order_line(card, orders) for card in ordered])


def order_line(card: dict, orders: dict) -> dict:
    fields = ["identifier", "title", "priority", "blockers"]
    return {f: card[f] for f in fields} | {
        "sortOrder": orders[card["identifier"]]
    }


@cli.command("next-batch")
@click.option("--project", required=True)
@click.option("--epic", default=None, help="Only this epic's sub-issues")
def next_batch_cmd(project: str, epic: str | None):
    considered = list_considered_todo_cards(project, epic, ())
    echo_json([considered_line(c) for c in considered])


def considered_line(card: dict) -> dict:
    return {
        "identifier": card["identifier"],
        "title": card["title"],
        "in_batch": card["reason"] is None,
        "reason": card["reason"],
    }


@cli.command("screenshot-tool")
def screenshot_tool_cmd():
    echo_json({"screenshot-tool": screenshot_tool()})


@cli.command("start-choice")
@click.option("--project", required=True)
@click.option("--branch", required=True, help="The current git branch")
@click.option("--epic", default=None, help="Only this epic's sub-issues")
@click.option(
    "--started",
    multiple=True,
    help="A card this run already started and stopped before reaching Doing; left out while it is still in Todo",
)
def start_choice_cmd(
    project: str, branch: str, epic: str | None, started: tuple[str, ...]
):
    considered = (
        list_considered_todo_cards(project, epic, started)
        if branch == MAIN_BRANCH
        else []
    )
    echo_json(known_card_choice(branch, start_choice(branch, considered)))


def known_card_choice(branch: str, choice: dict) -> dict:
    if choice["action"] != "resume":
        return choice
    known = next((c for c in branch_card_ids(branch) if card_exists(c)), None)
    return {"action": "resume", "card": known} if known else {"action": "ask"}


def card_exists(identifier: str) -> bool:
    try:
        get_issue(bearer_token(), identifier)
    except LinearError as error:
        if "not found" not in str(error).lower():
            raise
        return False
    return True


def list_considered_todo_cards(
    project: str, epic: str | None, started: tuple[str, ...]
) -> list[dict]:
    size = parallel_session_limit()
    ordered = cards_in_work_order(list_todo_cards(project))
    if epic:
        ordered = cards_of_epic(ordered, epic.upper())
    asked = [
        c
        | {
            "waits_on_answer": waits_for_answer(c),
            "old_layout": rewrite_template(c) != "none",
        }
        for c in ordered
    ]
    in_hand = frozenset(files_in_hand(main_folder()))
    return considered_cards(
        asked, size, frozenset(s.upper() for s in started), in_hand
    )


def waits_for_answer(card: dict) -> bool:
    return waits_on_answer(list_comments(bearer_token(), card["identifier"]))


@cli.command("cards-to-come")
@click.argument("merged")
@click.option("--project", required=True)
@click.option(
    "--batch", multiple=True, help="A card in the merged card's batch"
)
def cards_to_come_cmd(merged: str, project: str, batch: tuple[str, ...]):
    api_key = bearer_token()
    card = get_issue(api_key, merged)
    epic = epic_id(card)
    epic_cards = list_by_parent(epic) if epic else []
    batch_cards = [get_issue(api_key, name) for name in batch]
    todo = list_by_project_state(project, "Todo")
    echo_json(
        cards_to_come(
            todo + epic_cards + batch_cards,
            {c["identifier"] for c in epic_cards},
            {c["identifier"] for c in batch_cards},
        )
    )


@cli.command("set-project-view-manual")
@click.argument("project_id")
def set_project_view_manual_cmd(project_id: str):
    echo_json(set_project_view_manual(project_id))


@cli.command("state-drift")
@click.option(
    "--team",
    "team_key",
    default=None,
    help="Team key (e.g. WB); defaults to the key's first team",
)
def state_drift_cmd(team_key: str):
    echo_json(state_drift(team_key))


@cli.command("provision-states")
@click.option(
    "--team",
    "team_key",
    default=None,
    help="Team key (e.g. WB); defaults to the key's first team",
)
def provision_states_cmd(team_key: str):
    echo_json(provision_states(team_key))


@cli.command("label-drift")
def label_drift_cmd():
    echo_json(label_drift())


@cli.command("provision-labels")
def provision_labels_cmd():
    echo_json(provision_labels())


@cli.command("migrate-legacy-config")
def migrate_legacy_config_cmd():
    echo_json(migrate_from_legacy())


@cli.command("backfill-focus")
def backfill_focus_cmd():
    echo_json(backfill_focus())


@cli.command("backfill-unattended")
def backfill_unattended_cmd():
    echo_json(backfill_unattended())


@cli.command("backfill-parallel-sessions")
def backfill_parallel_sessions_cmd():
    echo_json(backfill_parallel_sessions())


# ---- Issue / comment / team / project / label / whoami subgroups ----


@cli.command("whoami")
def whoami_cmd():
    echo_json(whoami(bearer_token()))


@cli.group("issue")
def issue_group():
    pass


@issue_group.command("get")
@click.argument("identifier")
def issue_get_cmd(identifier: str):
    issue = get_issue(bearer_token(), identifier)
    if not issue:
        raise click.ClickException(f"Issue not found: {identifier}")
    echo_json(issue)


@issue_group.command("blockers")
@click.argument("identifier")
def issue_blockers_cmd(identifier: str):
    echo_json(get_issue_blockers(identifier))


@issue_group.command("description-changed-at")
@click.argument("identifier")
def issue_description_changed_at_cmd(identifier: str):
    echo_json(get_description_changed_at(identifier))


@issue_group.command("record-check")
@click.argument("identifier")
@click.option(
    "--read-at", required=True, help="When main was read (ISO 8601, UTC)"
)
@click.option(
    "--checked",
    required=True,
    help="The card's `issue get` JSON as it was checked: @path, or -",
)
@click.option(
    "--findings",
    default="",
    help="Inline text, @path to read a file, or - to read stdin",
)
def issue_record_check_cmd(
    identifier: str, read_at: str, checked: str, findings: str
):
    api = bearer_token()
    issue = get_issue(api, identifier)
    if not issue:
        raise click.ClickException(f"Issue not found: {identifier}")
    try:
        card = json.loads(read_text_arg(checked))
        body = record_body(card, read_at, read_text_arg(findings))
    except ValueError as error:
        raise click.ClickException(str(error)) from error
    create_comment(api, issue["id"], body)
    echo_json({"identifier": identifier, "checked_at": read_at})


@issue_group.command("check-scope")
@click.argument("identifier")
def issue_check_scope_cmd(identifier: str):
    api = bearer_token()
    issue = get_issue(api, identifier)
    if not issue:
        raise click.ClickException(f"Issue not found: {identifier}")
    echo_json(
        check_scope(
            issue,
            list_comments(api, identifier),
            lambda: sibling_comments(api, issue),
            main_commits_since,
        )
    )


@issue_group.command("rewrite-template")
@click.argument("identifier")
def issue_rewrite_template_cmd(identifier: str):
    issue = get_issue(bearer_token(), identifier)
    if not issue:
        raise click.ClickException(f"Issue not found: {identifier}")
    echo_json(rewrite_template(issue))


@issue_group.command("wording")
@click.argument("identifier")
def issue_wording_cmd(identifier: str):
    api = bearer_token()
    issue = get_issue(api, identifier)
    if not issue:
        raise click.ClickException(f"Issue not found: {identifier}")
    echo_json(card_wording(issue, list_comments(api, identifier)))


@issue_group.command("can-revise")
@click.argument("identifier")
def issue_can_revise_cmd(identifier: str):
    _, refusal = card_to_revise(bearer_token(), identifier)
    echo_json({"can_revise": refusal is None, "reason": refusal})


@issue_group.command("revise")
@click.argument("identifier")
@click.option(
    "--title",
    required=True,
    help="Inline text, @path to read a file, or - to read stdin",
)
@click.option(
    "--description",
    required=True,
    help="Inline text, @path to read a file, or - to read stdin",
)
def issue_revise_cmd(identifier: str, title: str, description: str):
    api = bearer_token()
    new_title = read_text_arg(title).strip()
    new_description = read_text_arg(description)
    issue, refusal = card_to_revise(api, identifier)
    if refusal:
        raise click.ClickException(refusal)
    echo_json(
        update_issue(
            api, issue["id"], title=new_title, description=new_description
        )
    )


def card_to_revise(api: str, identifier: str) -> tuple[dict, str | None]:
    issue = get_issue(api, identifier)
    if not issue:
        raise click.ClickException(f"Issue not found: {identifier}")
    return issue, revision_refusal(issue, project_config().get("project"))


@issue_group.command("block")
@click.argument("identifier")
@click.option("--by", "blocker", required=True, help="The blocking card")
def issue_block_cmd(identifier: str, blocker: str):
    echo_json(add_blocker(identifier, blocker))


@issue_group.command("unblock")
@click.argument("identifier")
@click.option("--by", "blocker", required=True, help="The blocking card")
def issue_unblock_cmd(identifier: str, blocker: str):
    if not remove_blocker(identifier, blocker):
        raise click.ClickException(f"{blocker} does not block {identifier}")
    echo_json({"identifier": identifier, "unblocked_from": blocker})


@issue_group.command("create")
@click.option("-t", "--team", required=True, help="Team key (e.g. WB)")
@click.option(
    "--project", "project_name", default=None, help="Project name or UUID"
)
@click.option(
    "--project-milestone",
    "milestone_name",
    default=None,
    help="Project milestone name or UUID",
)
@click.option(
    "--state",
    "state_name",
    default=None,
    help="State name (defaults to team default)",
)
@click.option("--title", required=True)
@click.option(
    "--description",
    default="",
    help="Inline text, @path to read a file, or - to read stdin",
)
@click.option(
    "--priority", type=int, default=None, help="0-4 (3=Medium default)"
)
@click.option("--labels", default=None, help="Comma-separated label names")
@click.option(
    "--parent",
    "parent_identifier",
    default=None,
    help="Parent issue identifier",
)
def issue_create_cmd(
    team: str,
    project_name: str | None,
    milestone_name: str | None,
    state_name: str | None,
    title: str,
    description: str,
    priority: int | None,
    labels: str | None,
    parent_identifier: str | None,
):
    api = bearer_token()
    team_obj = team_or_fail(api, team)
    project_id = resolve_project_id(api, project_name) if project_name else None
    echo_json(
        create_issue(
            api,
            team_id=team_obj["id"],
            title=title,
            description=read_text_arg(description),
            project_id=project_id,
            priority=priority,
            state_id=state_id_for_create(api, team, state_name),
            project_milestone_id=milestone_id_for_create(
                api, project_id, milestone_name
            ),
            label_ids=label_ids_for_create(api, labels),
            parent_id=parent_id_or_none(api, parent_identifier),
        )
    )


@issue_group.command("update")
@click.argument("identifier")
@click.option(
    "--state", "state_name", default=None, help="State name (e.g. Doing)"
)
@click.option(
    "--parent",
    "parent_identifier",
    default=None,
    help="Parent issue identifier",
)
@click.option(
    "--no-parent",
    "no_parent",
    is_flag=True,
    help="Clear the card's parent",
)
@click.option("--title", default=None)
@click.option(
    "--description",
    default=None,
    help="Inline text, @path to read a file, or - to read stdin",
)
@click.option(
    "--labels", default=None, help="Comma-separated label names (replaces)"
)
@click.option("--priority", type=int, default=None)
def issue_update_cmd(
    identifier: str,
    state_name: str | None,
    parent_identifier: str | None,
    no_parent: bool,
    title: str | None,
    description: str | None,
    labels: str | None,
    priority: int | None,
):
    if parent_identifier and no_parent:
        raise click.ClickException(
            "--parent and --no-parent cannot be used together"
        )
    api = bearer_token()
    issue_uuid = get_issue(api, identifier)["id"]
    echo_json(
        update_issue(
            api,
            issue_uuid,
            title=title,
            description=read_text_arg(description),
            priority=priority,
            state_id=state_id_for_update(api, identifier, state_name),
            parent_id=parent_id_or_none(api, parent_identifier),
            clear_parent=no_parent,
            label_ids=label_ids_for_update(api, labels),
        )
    )


@issue_group.command("attach")
@click.argument("identifier")
@click.option("--url", required=True)
@click.option(
    "--title",
    "attach_title",
    default=None,
    help="Attachment title (defaults to the URL)",
)
def issue_attach_cmd(identifier: str, url: str, attach_title: str | None):
    api = bearer_token()
    issue_uuid = get_issue(api, identifier)["id"]
    attachment_id = create_attachment(
        api,
        issue_uuid,
        title=attach_title or url,
        url=url,
    )
    echo_json({"id": attachment_id, "url": url})


@issue_group.command("archive")
@click.argument("identifier")
def issue_archive_cmd(identifier: str):
    api = bearer_token()
    not_found = f"Issue not found: {identifier}"
    try:
        issue = get_issue(api, identifier)
    except LinearError as error:
        raise click.ClickException(not_found) from error
    if not issue:
        raise click.ClickException(not_found)
    failure = f"Could not archive {identifier}"
    try:
        archived = archive_issue(issue["id"])
    except LinearError as error:
        raise click.ClickException(f"{failure}: {error}") from error
    if not archived:
        raise click.ClickException(f"{failure}: Linear reported no success")
    echo_json({"identifier": identifier, "archived": True})


@cli.group("comment")
def comment_group():
    pass


@comment_group.command("list")
@click.argument("issue_identifier")
def comment_list_cmd(issue_identifier: str):
    echo_json(list_comments(bearer_token(), issue_identifier))


@comment_group.command("save")
@click.argument("issue_identifier")
@click.option(
    "--to", "target", required=True, help="File to write the card's comments to"
)
def comment_save_cmd(issue_identifier: str, target: str):
    comments = list_comments(bearer_token(), issue_identifier)
    path = Path(target)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(comments_text(comments))
    click.echo(f"saved {len(comments)} comments to {target}")


@comment_group.command("create")
@click.argument("issue_identifier")
@click.option(
    "--body",
    required=True,
    help="Inline text, @path to read a file, or - to read stdin",
)
def comment_create_cmd(issue_identifier: str, body: str):
    api = bearer_token()
    issue_uuid = get_issue(api, issue_identifier)["id"]
    echo_json(create_comment(api, issue_uuid, read_text_arg(body)))


@cli.group("team")
def team_group():
    pass


@team_group.command("list")
def team_list_cmd():
    echo_json(list_teams(bearer_token()))


@team_group.command("state")
@click.option("-t", "--team", required=True, help="Team key (e.g. WB)")
def team_state_cmd(team: str):
    echo_json(list_team_states(bearer_token(), team))


@cli.group("project")
def project_group():
    pass


@project_group.command("list")
def project_list_cmd():
    echo_json(list_projects(bearer_token()))


@project_group.command("create")
@click.option("-t", "--team", required=True, help="Team key (e.g. WB)")
@click.option("--name", required=True)
@click.option("--description", default=None, help="Project subtitle")
@click.option(
    "--content",
    default=None,
    help="Long-form project body (Vision): inline text, @path, or - for stdin",
)
def project_create_cmd(
    team: str,
    name: str,
    description: str | None,
    content: str | None,
):
    api = bearer_token()
    team_obj = team_or_fail(api, team)
    project_id = create_project(
        api,
        team_obj["id"],
        name,
        description=description,
        content=read_text_arg(content),
    )
    set_project_view_manual(project_id)
    echo_json(get_project(api, project_id))


@project_group.command("get")
@click.argument("identifier")
def project_get_cmd(identifier: str):
    api = bearer_token()
    echo_json(get_project(api, resolve_project_id(api, identifier)))


@project_group.command("update")
@click.argument("identifier")
@click.option("--description", default=None, help="Project subtitle")
def project_update_cmd(identifier: str, description: str | None):
    if description is None:
        raise click.ClickException("Nothing to update — pass --description")
    api = bearer_token()
    update_project(
        api, resolve_project_id(api, identifier), description=description
    )
    echo_json({"identifier": identifier, "updated": True})


@cli.group("label")
def label_group():
    pass


@label_group.command("list")
def label_list_cmd():
    echo_json(workspace_labels())


# ---- CLI-only helpers ----


def echo_json(payload: dict | list) -> None:
    click.echo(json.dumps(payload))


def team_or_fail(api_key: str, team_key: str) -> dict:
    team = get_team(api_key, team_key)
    if not team:
        raise click.ClickException(f"Team not found: {team_key!r}")
    return team


def sibling_comments(api_key: str, issue: dict) -> list[dict]:
    if not issue.get("parent"):
        return []
    return [
        comment
        for card in list_by_parent(issue["parent"]["id"])
        if card["identifier"] != issue["identifier"]
        for comment in list_comments(api_key, card["identifier"])
    ]


def parent_id_or_none(
    api_key: str, parent_identifier: str | None
) -> str | None:
    if parent_identifier is None:
        return None
    return get_issue(api_key, parent_identifier)["id"]


def state_id_for_create(
    api_key: str,
    team_key: str,
    state_name: str | None,
) -> str | None:
    if state_name is None:
        return None
    for state in list_team_states(api_key, team_key):
        if state["name"] == state_name:
            return state["id"]
    raise click.ClickException(
        f"State {state_name!r} not found on team {team_key!r}"
    )


def state_id_for_update(
    api_key: str,
    identifier: str,
    state_name: str | None,
) -> str | None:
    if state_name is None:
        return None
    return resolve_state_for_issue(api_key, identifier, state_name)[1]


def milestone_id_for_create(
    api_key: str,
    project_id: str | None,
    name: str | None,
) -> str | None:
    if not name or looks_like_uuid(name):
        return name
    if not project_id:
        raise click.ClickException("--project-milestone needs --project")
    for milestone in list_milestones(project_id):
        if milestone["name"] == name:
            return milestone["id"]
    raise click.ClickException(f"Milestone {name!r} not found on project")


def label_ids_for_create(
    api_key: str,
    labels: str | None,
) -> list | None:
    if not labels:
        return None
    return resolve_workspace_labels(
        api_key, [n.strip() for n in labels.split(",")]
    )


def label_ids_for_update(
    api_key: str,
    labels: str | None,
) -> list | None:
    if labels is None:
        return None
    return resolve_workspace_labels(
        api_key, [n.strip() for n in labels.split(",")]
    )


if __name__ == "__main__":
    cli()
