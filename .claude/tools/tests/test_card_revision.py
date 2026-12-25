"""Tests for `issue revise`, the one command that changes a filed card's text.

Run with:
    python -m pytest .claude/tools/tests/test_card_revision.py
"""

import json
import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from click.testing import CliRunner

TOOLS_DIR = Path(__file__).parent.parent
sys.path.insert(0, str(TOOLS_DIR))

import linear_cli  # noqa: E402
from card_revision import revision_refusal  # noqa: E402


def card(column: str = "Todo", project: str | None = "Stride") -> dict:
    return {
        "id": "uuid-1",
        "identifier": "WB-1",
        "state": {"name": column},
        "project": {"name": project} if project else None,
    }


@pytest.mark.parametrize("column", ["Backlog", "Backburner", "Todo"])
def test_a_card_nobody_has_started_can_be_revised(column):
    assert revision_refusal(card(column), "Stride") is None


@pytest.mark.parametrize(
    "column", ["Doing", "In Review", "Waiting", "Done", "Canceled"]
)
def test_a_card_in_any_other_column_is_refused_by_name(column):
    refusal = revision_refusal(card(column), "Stride")

    assert f"WB-1 is in {column}" in refusal
    assert "Backlog, Backburner or Todo" in refusal


def test_another_projects_card_is_refused_with_where_to_run_it():
    refusal = revision_refusal(card(project="Lander"), "Stride")

    assert "Lander" in refusal
    assert "/linear:plan-work WB-1" in refusal


def test_a_card_in_no_project_is_refused():
    assert "no project" in revision_refusal(card(project=None), "Stride")


def run_revise(current: dict, *args: str):
    with (
        patch("linear_cli.bearer_token", return_value="key"),
        patch("linear_cli.project_config", return_value={"project": "Stride"}),
        patch("linear_cli.get_issue", return_value=current),
        patch(
            "linear_cli.update_issue", return_value={"identifier": "WB-1"}
        ) as update,
    ):
        result = CliRunner().invoke(
            linear_cli.cli, ["issue", "revise", "WB-1", *args]
        )
    return result, update


def test_revise_saves_the_text_and_leaves_the_column_alone(tmp_path):
    title, description = tmp_path / "title.txt", tmp_path / "description.md"
    title.write_text("Say when an export drops a picture\n")
    description.write_text("**For the reader**")

    result, update = run_revise(
        card(), "--title", f"@{title}", "--description", f"@{description}"
    )

    assert result.exit_code == 0, result.output
    update.assert_called_once_with(
        "key",
        "uuid-1",
        title="Say when an export drops a picture",
        description="**For the reader**",
    )


def test_revise_changes_nothing_on_a_card_that_started_meanwhile():
    result, update = run_revise(
        card("Doing"), "--title", "New", "--description", "New"
    )

    assert result.exit_code == 1
    assert "WB-1 is in Doing" in result.output
    update.assert_not_called()


def run_can_revise(current: dict) -> dict:
    with (
        patch("linear_cli.bearer_token", return_value="key"),
        patch("linear_cli.project_config", return_value={"project": "Stride"}),
        patch("linear_cli.get_issue", return_value=current),
    ):
        result = CliRunner().invoke(
            linear_cli.cli, ["issue", "can-revise", "WB-1"]
        )

    assert result.exit_code == 0, result.output
    return json.loads(result.output)


def test_can_revise_says_yes_or_gives_the_reason():
    assert run_can_revise(card()) == {"can_revise": True, "reason": None}
    refused = run_can_revise(card("Doing"))
    assert refused["can_revise"] is False
    assert "WB-1 is in Doing" in refused["reason"]
