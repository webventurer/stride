"""
Tests for fast_tests — timing every test, the everyday run's limit, and shared state.

They run the script against made-up test files written to a temporary folder,
and against sample reports kept in test/fixtures/fast-tests/.

Run with:
    python -m pytest .claude/tools/tests/test_fast_tests.py
"""

import importlib.util
import subprocess
import sys
import textwrap
from pathlib import Path

import pytest

TOOLS_DIR = Path(__file__).parent.parent
sys.path.insert(0, str(TOOLS_DIR))

import fast_tests  # noqa: E402

SAMPLES = TOOLS_DIR.parent.parent / "test" / "fixtures" / "fast-tests"
SYSTEM_PYTHON = Path("/usr/bin/python3")
RUNS = 2
HAS_XDIST = importlib.util.find_spec("xdist") is not None

SPEED = {
    "budget_seconds": {"mac": 30, "github": 60},
    "slow_files": ["edition/test_share_sync.py"],
}


def write_tests(folder, **files):
    folder.mkdir(parents=True, exist_ok=True)
    for name, body in files.items():
        (folder / f"{name}.py").write_text(textwrap.dedent(body))
    return folder


def pytest_command(folder, *options):
    return f"{sys.executable} -m pytest -q -p no:cacheprovider {folder} {' '.join(options)}"


def times(results):
    return {result.name.split("::")[-1]: result.seconds for result in results}


def test_it_times_a_fast_test_and_one_that_sleeps_and_draws_a_histogram(tmp_path, capsys):
    write_tests(
        tmp_path / "tests",
        test_both="""
            import time

            def test_fast(tmp_path):
                (tmp_path / "a.txt").write_text("a")

            def test_sleeps(tmp_path):
                time.sleep(0.6)
        """,
    )
    report = tmp_path / "report.xml"
    subprocess.run(pytest_command(tmp_path / "tests", f"--junitxml={report}"), shell=True, check=True)

    assert fast_tests.main(["timing", str(report)]) == 0
    output = capsys.readouterr().out
    assert "test_fast" in output and "test_sleeps" in output
    assert output.index("test_sleeps") < output.index("test_fast")
    assert "Histogram of test times:" in output
    assert "2 tests" in output


@pytest.mark.parametrize(
    "report, fast, slow",
    [
        ("pytest.xml", "test_total", "test_share_sync"),
        ("node-test.xml", "adds up a total", "syncs the share"),
        ("vitest.json", "orders adds up a total", "orders syncs the share"),
        ("jest.json", "orders adds up a total", "orders syncs the share"),
    ],
)
def test_it_reads_each_runners_report(report, fast, slow):
    seconds = times(fast_tests.parse_report(SAMPLES / report))

    assert seconds[fast] < 0.01
    assert seconds[slow] > 1


def test_it_leaves_skipped_tests_out_of_the_times():
    names = times(fast_tests.parse_report(SAMPLES / "pytest.xml"))

    assert "test_skipped" not in names


def test_it_lists_the_slowest_first_and_only_the_slowest_ten():
    results = [fast_tests.Result(f"t{n}", n / 10, False) for n in range(25)]

    top = fast_tests.slowest(results)

    assert [result.name for result in top][:2] == ["t24", "t23"]
    assert len(top) == 10


def test_the_histogram_counts_each_test_in_its_band():
    results = [fast_tests.Result("a", 0.01, False), fast_tests.Result("b", 0.02, False)]
    results += [fast_tests.Result("c", 3, False)]

    lines = fast_tests.histogram_lines(results)

    assert lines[0].endswith(" 2") and "< 0.1s" in lines[0]
    assert lines[4].endswith(" 1") and "2-5s" in lines[4]


def test_a_report_it_cannot_read_says_so_and_changes_nothing(capsys):
    status = fast_tests.main(["timing", str(SAMPLES / "unsupported.txt")])

    assert status == fast_tests.UNSUPPORTED_STATUS
    assert "is not a report this script reads" in capsys.readouterr().err


def test_it_says_so_when_the_command_wrote_no_report(tmp_path, capsys):
    speed_file = tmp_path / "speed.json"
    speed_file.write_text("{}")

    status = fast_tests.main(["run", "--speed-file", str(speed_file), "--command", "true"])

    assert status == fast_tests.UNSUPPORTED_STATUS
    assert "wrote no report" in capsys.readouterr().err


def test_the_github_limit_applies_when_ci_is_set_and_the_mac_limit_when_it_is_not():
    assert fast_tests.budget_for(SPEED, {"CI": "true"}) == 60
    assert fast_tests.budget_for(SPEED, {}) == 30


def test_the_slow_files_are_left_out_of_the_everyday_run_and_back_in_the_full_one(tmp_path):
    write_tests(tmp_path / "edition", test_share_sync="", test_orders="")

    everyday = fast_tests.select_files(["edition/test_*.py"], SPEED, tmp_path, {})
    full = fast_tests.select_files(["edition/test_*.py"], SPEED, tmp_path, {"FAST_TESTS_ALL": "1"})

    assert everyday == ["edition/test_orders.py"]
    assert full == ["edition/test_orders.py", "edition/test_share_sync.py"]


@pytest.mark.skipif(not SYSTEM_PYTHON.exists(), reason="no system Python")
def test_the_files_command_runs_on_the_system_python(tmp_path):
    write_tests(tmp_path / "edition", test_orders="")
    (tmp_path / "speed.json").write_text("{}")
    script = TOOLS_DIR / "fast_tests.py"

    arguments = ["--speed-file", "speed.json", "edition/test_*.py"]
    result = subprocess.run(
        [SYSTEM_PYTHON, script, "files", *arguments],
        cwd=tmp_path,
        capture_output=True,
        text=True,
    )

    assert result.stdout.split() == ["edition/test_orders.py"], result.stderr


def test_the_files_command_leaves_hidden_folders_alone(tmp_path):
    write_tests(tmp_path / "edition", test_orders="")
    write_tests(tmp_path / ".venv" / "foo", test_bar="")

    files = fast_tests.select_files(["**/test_*.py"], SPEED, tmp_path, {})

    assert files == ["edition/test_orders.py"]


def test_a_run_past_the_limit_fails_names_the_ten_slowest_and_the_skill(tmp_path, capsys):
    write_tests(
        tmp_path / "tests",
        test_slow="""
            import time

            def test_sleeps():
                time.sleep(2)
        """,
    )
    speed = {"budget_seconds": {"mac": 1, "github": 1}}
    command = pytest_command(tmp_path / "tests", "--junitxml={report}")

    assert fast_tests.run_limited([command], speed, {}) == 1

    output = capsys.readouterr().out
    assert "over the 1s limit" in output
    assert "The 10 slowest tests:" in output and "test_sleeps" in output
    assert "/fast-tests" in output


QUICK_REPORT = SAMPLES / "node-test.xml"


def runner_that_writes_a_report():
    return f"cp {QUICK_REPORT} {{report}}"


def test_a_run_inside_the_limit_passes(capsys):
    speed = {"budget_seconds": {"mac": 1, "github": 1}}

    assert fast_tests.run_limited([runner_that_writes_a_report()], speed, {}) == 0
    assert "inside the 1s limit" in capsys.readouterr().out


def test_the_limit_is_chosen_by_machine_when_a_run_is_checked():
    speed = {"budget_seconds": {"mac": 0, "github": 60}}
    command = runner_that_writes_a_report()

    assert fast_tests.run_limited([command], speed, {}) == 1
    assert fast_tests.run_limited([command], speed, {"CI": "true"}) == 0


def test_a_failing_suite_stops_the_run_and_keeps_its_exit_status():
    speed = {"budget_seconds": {"mac": 30, "github": 60}}

    assert fast_tests.run_limited([f"{sys.executable} -c 'raise SystemExit(3)'"], speed, {}) == 3


CHECK = """
    import os
    import time
    from pathlib import Path

    def check(shared_file, markers, me, other):
        shared_file.write_text(me)
        (markers / f"{os.getppid()}-{me}.here").write_text("")
        for _ in range(0 if os.environ.get("RUN_ALONE") else 60):
            if (markers / f"{os.getppid()}-{other}.here").exists():
                break
            time.sleep(0.05)
        assert shared_file.read_text() == me
"""

SHARED_PATH_TESTS = CHECK + """
    FOLDER = Path("{folder}")

    def test_one():
        check(FOLDER / "shared.txt", FOLDER, "one", "two")

    def test_two():
        check(FOLDER / "shared.txt", FOLDER, "two", "one")
"""

OWN_FOLDER_TESTS = CHECK + """
    FOLDER = Path("{folder}")

    def test_one(tmp_path_factory):
        check(tmp_path_factory.mktemp("one") / "shared.txt", FOLDER, "one", "two")

    def test_two(tmp_path_factory):
        check(tmp_path_factory.mktemp("two") / "shared.txt", FOLDER, "two", "one")
"""


@pytest.mark.skipif(not HAS_XDIST, reason="needs pytest-xdist")
def test_two_tests_that_write_the_same_path_are_reported_and_after_the_fix_none_are(tmp_path):
    shared = write_tests(tmp_path / "shared", test_shared=SHARED_PATH_TESTS.replace("{folder}", str(tmp_path)))
    own = write_tests(tmp_path / "own", test_own=OWN_FOLDER_TESTS.replace("{folder}", str(tmp_path)))

    def find(folder):
        serial = "RUN_ALONE=1 " + pytest_command(folder, "--junitxml={report}")
        parallel = pytest_command(folder, "-n 2", "--junitxml={report}")
        return fast_tests.sharing_state(serial, parallel, runs=RUNS)

    failures = find(shared)
    assert sum(failures.values()) == RUNS
    assert not find(own)
