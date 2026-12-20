"""
Check that each script the docs run with uv says what it needs.

Without a header, uv builds whatever project it is run in, and leaves a
`.venv` and a `uv.lock` in a folder that belongs to the person. Without a
Python version, it can pick one too old to load the script.
"""

import re
from pathlib import Path

CLAUDE_DIR = Path(__file__).resolve().parents[2]
DOCUMENTED_RUN = re.compile(r"uv run (?:<[^>]+>/)?\.claude/([\w./-]+\.py)")
DOCS = [
    *CLAUDE_DIR.glob("commands/linear/**/*.md"),
    *CLAUDE_DIR.glob("skills/parallel-sessions/**/*.md"),
    CLAUDE_DIR / "tools/README.md",
]


def scripts_run_with_uv() -> set[str]:
    return {
        script
        for doc in DOCS
        for script in DOCUMENTED_RUN.findall(doc.read_text())
    }


def scripts_lacking(line: str) -> list[str]:
    return sorted(
        script
        for script in scripts_run_with_uv()
        if line not in (CLAUDE_DIR / script).read_text()
    )


def test_every_script_run_with_uv_has_a_header():
    assert "tools/hand_work.py" in scripts_run_with_uv()
    assert scripts_lacking("# /// script\n") == []


def test_every_script_run_with_uv_names_its_python():
    assert scripts_lacking('# requires-python = ">=3.11"\n') == []
