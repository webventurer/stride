"""Tests for stride's own speed settings — the slow files the everyday run leaves out.

Run with:
    python -m pytest .claude/tools/tests/test_stride_speed.py
"""

import os
import subprocess
import sys
from pathlib import Path

TOOLS_DIR = Path(__file__).parent.parent
sys.path.insert(0, str(TOOLS_DIR))

import fast_tests  # noqa: E402


def collect(files, env_extra):
    root = TOOLS_DIR.parent.parent
    env = {key: value for key, value in os.environ.items() if key != "FAST_TESTS_ALL"}
    command = [sys.executable, "-m", "pytest", "--collect-only", "-q", "-p", "no:cacheprovider", *files]
    done = subprocess.run(command, cwd=root, env={**env, **env_extra}, capture_output=True, text=True)
    return done.stdout


def test_stride_leaves_its_slow_files_out_of_the_everyday_run_and_runs_them_in_the_full_one():
    speed = fast_tests.load_speed(TOOLS_DIR.parent.parent / "test" / "test-speed.json")
    slow = [name for name in speed["slow_files"] if name.endswith(".py")]

    everyday = collect(slow, {})
    full = collect(slow, {"FAST_TESTS_ALL": "1"})

    assert all(f"{name}::" not in everyday for name in slow)
    assert all(f"{name}::" in full for name in slow)


def test_the_template_conftest_matches_strides_apart_from_the_speed_file_path():
    root = TOOLS_DIR.parent.parent
    template = (root / ".claude/skills/fast-tests/templates/conftest.py").read_text()
    strides = (root / "conftest.py").read_text()

    def without_speed_file(text):
        return [line for line in text.splitlines() if not line.startswith("SPEED_FILE")]

    assert without_speed_file(template) == without_speed_file(strides)
