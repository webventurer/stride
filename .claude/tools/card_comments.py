"""
Reads a card's comments for the checks that compare work with its card.

`comments_text` is the file the reviewers get, since they can't reach Linear
themselves. `card_wording` is the card as it is meant to be read: its title and
description, then every comment that clarifies it. A comment clarifies unless it
opens as one of stride's own records, and even a record counts from the line
`**Clarifies this card**` on. A revision writes in what still applies, so
comments from before the latest `**Card revised**` no longer count.
"""

CLARIFIES_HEADING = "**Clarifies this card**"
REVISED_HEADING = "**Card revised**"
RECORD_HEADINGS = (
    "**Card checked**",
    "**Late check notes**",
    "**Vision trace**",
    "**Sent back to planning**",
    "**Lesson question from",
)


def comments_text(comments: list[dict]) -> str:
    return "\n".join(comment_block(c) for c in oldest_first(comments))


def oldest_first(comments: list[dict]) -> list[dict]:
    return sorted(comments, key=lambda comment: comment["createdAt"])


def comment_block(comment: dict) -> str:
    author = (comment.get("user") or {}).get("name", "unknown")
    return f"### {author}, {comment['createdAt']}\n\n{comment['body']}\n"


def card_wording(card: dict, comments: list[dict]) -> str:
    clarifying = [
        clarifying_text(comment["body"].strip())
        for comment in since_last_revision(comments)
    ]
    parts = [card["title"], card.get("description") or "", *clarifying]
    return "\n\n".join(part for part in parts if part)


def since_last_revision(comments: list[dict]) -> list[dict]:
    ordered = oldest_first(comments)
    revisions = [
        place
        for place, comment in enumerate(ordered, start=1)
        if comment["body"].lstrip().startswith(REVISED_HEADING)
    ]
    return ordered[max(revisions, default=0) :]


def clarifying_text(body: str) -> str:
    if not body.startswith(RECORD_HEADINGS):
        return body
    _, heading, clarification = body.partition(f"\n{CLARIFIES_HEADING}")
    return f"{CLARIFIES_HEADING}{clarification}" if heading else ""
