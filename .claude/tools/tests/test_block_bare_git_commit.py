"""
Tests for the bare-commit guard (.claude/hooks/pretooluse/block_bare_git_commit.sh).

Each row of the table is piped to the real hook as JSON, the way Claude Code
and Codex send it, with the hook process started in the project root (as Codex
does) and the shell's folder in the payload's cwd.
"""

import json
import shutil
import subprocess
from pathlib import Path

import pytest

HOOKS_DIR = (
    Path(__file__).resolve().parent.parent.parent / "hooks" / "pretooluse"
)
GIT = ["git", "-c", "user.name=test", "-c", "user.email=test@example.com"]

ALLOWED = 0
REFUSED = 2

ROWS = [
    ("git -C {scratch} commit -m init", "project", ALLOWED),
    ("cd {scratch} && git commit -m init", "project", ALLOWED),
    ("git commit -m init", "scratch", ALLOWED),
    ("git status", "project", ALLOWED),
    ("git commit -m x", "project", REFUSED),
    ("git commit -m x", "subfolder", REFUSED),
    ("git commit -m x", "worktree", REFUSED),
    ("git commit -m x", "linked", REFUSED),
    ("git -C {project} commit -m x", "scratch", REFUSED),
    ("git -C {worktree} commit -m x", "scratch", REFUSED),
    ("git -c k=v commit -m x", "project", REFUSED),
    ("git --no-pager commit -m x", "project", REFUSED),
    ("git -C {scratch} commit -m a && git commit -m b", "project", REFUSED),
    ("cd {scratch} && cd {project} && git commit -m x", "scratch", REFUSED),
    ("(cd {scratch}); git commit -m x", "project", REFUSED),
    ("git commit -m x", "plain", REFUSED),
    ("git commit -m x", "missing", REFUSED),
    ("git -C {missing} commit -m x", "project", REFUSED),
    (
        "mkdir {missing} && cd {missing} && git init -q && git commit -m x",
        "scratch",
        REFUSED,
    ),
    ("GIT_DIR={project}/.git git commit -m x", "scratch", REFUSED),
    ("git --git-dir={project}/.git commit -m x", "scratch", REFUSED),
    ('grep -rn "git commit" .claude/', "project", ALLOWED),
    ("echo 'git commit'", "project", ALLOWED),
    ('echo "git commit"', "project", ALLOWED),
    ("echo hi # git commit", "project", ALLOWED),
    ("cat > notes.md <<'EOF'\nrun git commit later\nEOF", "project", ALLOWED),
    ("cat <<EOF\nrun git commit later\nEOF\ngit status", "project", ALLOWED),
    ('echo "git commit" && git -C {scratch} commit -m a', "project", ALLOWED),
    ('echo "git commit" && git commit -m x', "project", REFUSED),
    ("echo a\ngit commit -m x", "project", REFUSED),
    ("git \\\n commit -m x", "project", REFUSED),
    ("FOO=1 git commit -m x", "project", REFUSED),
    ("if true; then git commit -m x; fi", "project", REFUSED),
    ("echo hi | git commit -F -", "project", REFUSED),
    ('echo "git commit', "project", REFUSED),
    ('echo "$(git commit -m x)"', "project", REFUSED),
    ("echo `git commit -m x`", "project", REFUSED),
    ("cat <<EOF\n$(git commit -m x)\nEOF", "project", REFUSED),
    ("cat <<EOF\nrun git commit later", "project", REFUSED),
    ('echo "git commit', "scratch", ALLOWED),
    ("git commit -m x", "nested", ALLOWED),
    ("git --git-dir=.git status", "project", ALLOWED),
    ("git --no-pager log", "project", ALLOWED),
    ("git --config-env user.name=NAME commit -m x", "project", REFUSED),
    ("git --attr-source HEAD commit -m x", "project", REFUSED),
    ("cd {project} || cd {scratch}; git commit -m x", "scratch", REFUSED),
    ("cd {scratch} | git commit -m x", "project", REFUSED),
    ("cd {scratch} & git commit -m x", "project", REFUSED),
    ("false && cd {scratch}; git commit -m x", "project", REFUSED),
    (">/dev/null git commit -m x", "project", REFUSED),
    ("2>&1 git commit -m x", "project", REFUSED),
    ("env git commit -m x", "project", REFUSED),
    ("env -i git commit -m x", "project", REFUSED),
    ("env -u FOO git commit -m x", "project", REFUSED),
    ("env --unset FOO git commit -m x", "project", REFUSED),
    ("sudo -u foo git commit -m x", "project", REFUSED),
    ("sudo --user foo git commit -m x", "project", REFUSED),
    ("command -p git commit -m x", "project", REFUSED),
    ("time -p git commit -m x", "project", REFUSED),
    ("env -u FOO git commit -m x", "scratch", ALLOWED),
    ("git commit -m x 2>&1", "scratch", ALLOWED),
    ("git --git-dir {project}/.git commit -m x", "scratch", REFUSED),
    ("git --work-tree {project} commit -m x", "scratch", REFUSED),
    ('cd {project} && echo "git commit', "scratch", REFUSED),
    ('git -C {scratch} commit -m a && echo "git commit', "project", REFUSED),
    ("git -C {lnk}/.. commit -m x", "project", REFUSED),
    ("bash -c 'git commit -m x'", "project", ALLOWED),
    (
        "git -C {scratch} add -A; git -C {scratch} commit -qm base | cat",
        "project",
        ALLOWED,
    ),
    (
        "git -C {scratch} commit -m a && echo $(git -C {scratch} rev-parse HEAD)",
        "project",
        ALLOWED,
    ),
    (
        "cat > {scratch}/exp.sh <<'EOF'\ngit -C {scratch} commit -m a\nEOF\n"
        "bash {scratch}/exp.sh",
        "project",
        ALLOWED,
    ),
    ("ls && cd {scratch} && git -C {scratch} commit -m x", "project", REFUSED),
    (
        'git -C {scratch} commit -m "git commit test" && echo $(pwd)',
        "project",
        REFUSED,
    ),
    (
        'git -C {scratch} commit -qm "base; first" | cat; echo $(pwd)',
        "project",
        ALLOWED,
    ),
    (
        'git -C "{scratch}" commit -qm "base; first" | cat; echo $(pwd)',
        "project",
        REFUSED,
    ),
]

TRAILER = (
    "You MUST invoke the /commit skill using the Skill tool before committing.\n"
    "Do not call do_commit.sh directly — follow the multi-pass workflow first.\n"
    "A commit is only allowed when git shows it lands in a repository outside this project;\n"
    "one whose folder cannot be worked out is refused.\n"
)


@pytest.fixture(scope="module")
def folders(tmp_path_factory):
    root = tmp_path_factory.mktemp("guard").resolve()
    project = root / "project"
    scratch = root / "scratch"
    for repository in (project, scratch):
        repository.mkdir()
        subprocess.run(["git", "init", "-q"], cwd=repository, check=True)
    shutil.copytree(HOOKS_DIR, project / ".claude/hooks/pretooluse")
    (project / "docs").mkdir()
    subprocess.run(
        [*GIT, "commit", "--allow-empty", "-qm", "init"],
        cwd=project,
        check=True,
    )
    subprocess.run(
        ["git", "worktree", "add", "-q", root / "worktree"],
        cwd=project,
        check=True,
    )
    (project / "nested").mkdir()
    subprocess.run(["git", "init", "-q"], cwd=project / "nested", check=True)
    (scratch / "lnk").symlink_to(project / "docs")
    (root / "plain").mkdir()
    (root / "linked").symlink_to(project)
    return {
        "project": project,
        "subfolder": project / "docs",
        "scratch": scratch,
        "worktree": root / "worktree",
        "linked": root / "linked",
        "plain": root / "plain",
        "lnk": scratch / "lnk",
        "nested": project / "nested",
        "missing": root / "missing",
    }


def run_guard(folders, command, shell_folder):
    payload = {
        "tool_input": {"command": command.format(**folders)},
        "cwd": str(folders[shell_folder]),
    }
    return subprocess.run(
        [
            "bash",
            folders["project"]
            / ".claude/hooks/pretooluse/block_bare_git_commit.sh",
        ],
        input=json.dumps(payload),
        capture_output=True,
        text=True,
        cwd=folders["project"],
    )


@pytest.mark.parametrize("command, shell_folder, expected", ROWS)
def test_guard_decision(folders, command, shell_folder, expected):
    result = run_guard(folders, command, shell_folder)

    assert result.returncode == expected, result.stderr


def test_unplaced_commit_is_shown_the_two_step_way(folders):
    command = (
        "mkdir {missing} && cd {missing} && git init -q && git commit -m x"
    )

    result = run_guard(folders, command, "scratch")

    assert result.returncode == REFUSED
    assert "could not work out which repository" in result.stderr
    assert TRAILER in result.stderr
    assert "Create the repository in an earlier command" in result.stderr
    assert "git -C <full path> commit" in result.stderr
    assert "with no quotes round it" in result.stderr


@pytest.mark.parametrize(
    "command, heading",
    [
        (
            "git commit -m x",
            'BLOCKED: "git commit" into this project (or one of its worktrees) is not allowed.',
        ),
        (
            "GIT_DIR={project}/.git git commit -m x",
            'BLOCKED: "git commit" with GIT_DIR or GIT_WORK_TREE set is not allowed.',
        ),
    ],
)
def test_other_refusals_keep_their_wording(folders, command, heading):
    result = run_guard(folders, command, "project")

    assert result.returncode == REFUSED
    assert result.stderr == f"{heading}\n\n{TRAILER}"


@pytest.mark.parametrize(
    "command, expected",
    [
        ("git -C {scratch} commit -m x", REFUSED),
        ('echo "git commit"', REFUSED),
        ("git status", ALLOWED),
    ],
)
def test_without_python_the_words_are_refused(
    folders, tmp_path, command, expected
):
    tools = tmp_path / "bin"
    tools.mkdir()
    for name in ("dirname", "grep", "cat"):
        (tools / name).symlink_to(shutil.which(name))
    payload = {
        "tool_input": {"command": command.format(**folders)},
        "cwd": str(folders["project"]),
    }

    result = subprocess.run(
        [
            "/bin/bash",
            folders["project"]
            / ".claude/hooks/pretooluse/block_bare_git_commit.sh",
        ],
        input=json.dumps(payload),
        capture_output=True,
        text=True,
        env={"PATH": str(tools)},
    )

    assert result.returncode == expected, result.stderr
