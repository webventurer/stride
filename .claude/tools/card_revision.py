"""Says whether `/linear:plan-work` may revise a card already on the board.

A revision takes a card nobody has started, in the project it is run in. The
column is read again as the revision is saved, so a card that started while
the draft was being written is left alone.
"""

REVISABLE_COLUMNS = ("Backlog", "Backburner", "Todo")


def revision_refusal(card: dict, project: str) -> str | None:
    identifier = card["identifier"]
    card_project = (card["project"] or {}).get("name")
    if card_project is None:
        return f"{identifier} is in no project, so no repo can revise it."
    if card_project != project:
        return (
            f"{identifier} belongs to {card_project}: run "
            f"/linear:plan-work {identifier} from that project's repo."
        )
    column = card["state"]["name"]
    if column not in REVISABLE_COLUMNS:
        return (
            f"{identifier} is in {column}. A revision takes a card in "
            "Backlog, Backburner or Todo."
        )
    return None
