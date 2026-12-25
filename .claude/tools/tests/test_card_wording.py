"""Tests for which comments clarify a card, and so count as part of its wording.

Run with:
    python -m pytest .claude/tools/tests/test_card_wording.py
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
from card_check_record import check_scope, record_body  # noqa: E402
from card_comments import card_wording  # noqa: E402

CARD = {"title": "Export slides", "description": "Every picture is kept."}
PLAIN_WORDING = "Export slides\n\nEvery picture is kept."


def comment(body: str, day: int = 1) -> dict:
    return {"body": body, "createdAt": f"2026-01-{day:02}T09:00:00.000Z"}


def test_a_card_with_no_comments_reads_as_its_title_and_description():
    assert card_wording(CARD, []) == PLAIN_WORDING


@pytest.mark.parametrize(
    "body",
    [
        "**Clarifies this card**\n\nA logo counts as a picture.",
        "**Lesson from WB-5**\n\nTest each file type.",
        "Answer: yes, logos too.",
        "Logos count as pictures.",
    ],
)
def test_a_clarifying_comment_is_part_of_the_wording(body):
    assert card_wording(CARD, [comment(body)]) == f"{PLAIN_WORDING}\n\n{body}"


@pytest.mark.parametrize(
    "body",
    [
        "**Card checked** against `main` as of 2026-01-01T09:00:00Z.",
        "**Late check notes**\n\nA duplicate picture.",
        "**Vision trace**\n\nFits another line better.",
        "**Sent back to planning**\n\n**Context:** exports.",
        "**Lesson question from WB-5**\n\n**Context:** exports.",
    ],
)
def test_strides_own_record_adds_nothing(body):
    assert card_wording(CARD, [comment(body)]) == PLAIN_WORDING


def test_the_clarifying_part_of_a_check_record_counts():
    clarifies = "**Clarifies this card**\n\nA logo counts as a picture."
    record = f"**Card checked** against `main`.\n\n- A note\n\n{clarifies}"

    wording = card_wording(CARD, [comment(record)])

    assert wording == f"{PLAIN_WORDING}\n\n{clarifies}"


def test_a_revision_carries_everything_said_before_it():
    comments = [
        comment("**Card revised**\n\nLogos are in the text now.", day=2),
        comment("Logos count as pictures.", day=1),
        comment("**Lesson from WB-6**\n\nTest a blank slide.", day=3),
    ]

    assert card_wording(CARD, comments) == (
        f"{PLAIN_WORDING}\n\n**Lesson from WB-6**\n\nTest a blank slide."
    )


def test_the_start_check_ignores_comments_a_revision_wrote_in():
    read_at = "2026-01-01T09:00:00Z"
    comments = [
        comment("Logos count as pictures.", day=2),
        comment("**Card revised**\n\nLogos are in the text now.", day=3),
        comment(record_body(CARD, read_at), day=4),
    ]

    scope = check_scope(CARD, comments, lambda: [], lambda since: [])

    assert scope == {"check": "none", "since": read_at}


def test_the_start_check_reads_a_siblings_revision():
    read_at = "2026-01-01T09:00:00Z"
    sibling = [comment("**Card revised**\n\nIt no longer exports.", day=5)]

    scope = check_scope(
        CARD,
        [comment(record_body(CARD, read_at), day=4)],
        lambda: sibling,
        lambda since: [],
    )

    assert scope["check"] == "changes"


def test_issue_wording_prints_the_card_with_its_clarifying_comments():
    with (
        patch("linear_cli.bearer_token", return_value="key"),
        patch("linear_cli.get_issue", return_value=CARD),
        patch("linear_cli.list_comments", return_value=[comment("Logos too.")]),
    ):
        result = CliRunner().invoke(
            linear_cli.cli, ["issue", "wording", "WB-1"]
        )

    assert result.exit_code == 0, result.output
    assert json.loads(result.output) == f"{PLAIN_WORDING}\n\nLogos too."
