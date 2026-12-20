"""
Keep a project's everyday test run fast: time every test, enforce the limit, find shared state.

The /fast-tests skill runs this script. A project that has taken the skill's
advice holds its own copy beside its tests, so CI runs the limit without
stride installed. It reads only the standard library.

Subcommands:
    timing REPORT              list every test's time, slowest first, with a histogram
    files --speed-file F GLOB  list test files, leaving out the slow ones unless
                               FAST_TESTS_ALL is set
    run --speed-file F --command C ...
                               run each command, then fail when the total time passes
                               the limit; {report} in a command is where it writes its
                               report
    shared-state --serial C --parallel C
                               find tests that fail side by side but pass alone

Reports it reads: JUnit XML (pytest, `node --test`) and the JSON that vitest and
jest write (`--reporter=json`, `--json`).
"""

import argparse
import glob
import json
import os
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET
from collections import Counter, namedtuple
from pathlib import Path

ALL_ENV = "FAST_TESTS_ALL"
SLOWEST_COUNT = 10
HISTOGRAM_EDGES = (0.1, 0.5, 1, 2, 5)
HISTOGRAM_WIDTH = 40
UNSUPPORTED_STATUS = 2

Result = namedtuple("Result", "name seconds failed")


class UnsupportedReport(Exception):
    pass


def parse_report(path):
    if not Path(path).exists():
        raise UnsupportedReport(
            "The test command wrote no report. "
            "Check that it ran and that it contains {report}."
        )
    text = Path(path).read_text()
    start = text.lstrip()[:1]
    try:
        if start == "<":
            return junit_results(text)
        if start == "{":
            return jest_results(text)
    except (ET.ParseError, ValueError, KeyError, TypeError) as error:
        raise UnsupportedReport(f"{path} is not a report this script reads: {error}")
    raise UnsupportedReport(
        f"{path} is not a report this script reads. "
        "It reads JUnit XML and the JSON that vitest and jest write."
    )


def junit_results(text):
    results = []
    for case in ET.fromstring(text).iter("testcase"):
        if case.find("skipped") is not None:
            continue
        name = case.get("name", "")
        if case.get("classname"):
            name = f"{case.get('classname')}::{name}"
        failed = case.find("failure") is not None or case.find("error") is not None
        results.append(Result(name, float(case.get("time") or 0), failed))
    return results


def jest_results(text):
    results = []
    for file in json.loads(text)["testResults"]:
        for test in file.get("assertionResults", []):
            if test["status"] not in ("passed", "failed"):
                continue
            name = f"{file['name']}::{test['fullName']}"
            seconds = (test.get("duration") or 0) / 1000
            results.append(Result(name, seconds, test["status"] == "failed"))
    return results


def slowest(results, count=SLOWEST_COUNT):
    return sorted(results, key=lambda result: result.seconds, reverse=True)[:count]


def timing_lines(results):
    lines = [f"{result.seconds:8.3f}s  {result.name}" for result in slowest(results, len(results))]
    total = sum(result.seconds for result in results)
    lines.append(f"{len(results)} tests, {total:.1f}s added up")
    return lines + ["", "Histogram of test times:"] + histogram_lines(results)


def histogram_lines(results):
    labels = [f"< {HISTOGRAM_EDGES[0]}s"]
    labels += [f"{low}-{high}s" for low, high in zip(HISTOGRAM_EDGES, HISTOGRAM_EDGES[1:])]
    labels.append(f">= {HISTOGRAM_EDGES[-1]}s")
    counts = [0] * len(labels)
    for result in results:
        counts[sum(result.seconds >= edge for edge in HISTOGRAM_EDGES)] += 1
    scale = max(counts + [1]) / HISTOGRAM_WIDTH
    return [
        f"  {label:>10}  {'#' * round(count / scale):<{HISTOGRAM_WIDTH}} {count}"
        for label, count in zip(labels, counts)
    ]


def load_speed(path):
    return json.loads(Path(path).read_text())


def machine(env=os.environ):
    return "github" if env.get("CI") else "mac"


def budget_for(speed, env=os.environ):
    return speed["budget_seconds"][machine(env)]


def slow_paths(speed, root):
    return {(Path(root) / name).resolve() for name in speed.get("slow_files", [])}


def select_files(patterns, speed, root, env=os.environ):
    inside_root = os.path.join(glob.escape(str(root)), "")
    files = {
        os.path.relpath(path, root)
        for pattern in patterns
        for path in glob.glob(inside_root + pattern, recursive=True)
    }
    if not env.get(ALL_ENV):
        slow = slow_paths(speed, root)
        files = {name for name in files if (Path(root) / name).resolve() not in slow}
    return sorted(files)


def over_limit_lines(elapsed, speed, results, env=os.environ):
    lines = [f"Tests took {elapsed:.1f}s, over the {budget_for(speed, env)}s limit for {machine(env)}."]
    lines.append(f"The {SLOWEST_COUNT} slowest tests:")
    lines += [f"  {result.seconds:.2f}s  {result.name}" for result in slowest(results)]
    return lines + ["Run /fast-tests to get back under the limit."]


def run_command(command, folder, number, cwd):
    report = Path(folder) / f"report-{number}"
    status = subprocess.run(command.replace("{report}", str(report)), shell=True, cwd=cwd).returncode
    return status, report


def run_limited(commands, speed, env=os.environ, cwd=None):
    results = []
    started = time.monotonic()
    with tempfile.TemporaryDirectory() as folder:
        for number, command in enumerate(commands):
            status, report = run_command(command, folder, number, cwd)
            if status:
                return status
            results += parse_report(report)
    elapsed = time.monotonic() - started
    if elapsed > budget_for(speed, env):
        print("\n".join(over_limit_lines(elapsed, speed, results, env)))
        return 1
    print(f"Tests took {elapsed:.1f}s, inside the {budget_for(speed, env)}s limit for {machine(env)}.")
    return 0


def failed_names(command, cwd):
    with tempfile.TemporaryDirectory() as folder:
        _, report = run_command(command, folder, 0, cwd)
        return {result.name for result in parse_report(report) if result.failed}


def sharing_state(serial, parallel, runs, cwd=None):
    alone = failed_names(serial, cwd)
    failures = Counter()
    for _ in range(runs):
        failures.update(failed_names(parallel, cwd) - alone)
    return failures


def main(argv=None):
    args = parser().parse_args(argv)
    try:
        return args.action(args)
    except UnsupportedReport as error:
        print(error, file=sys.stderr)
        return UNSUPPORTED_STATUS


def timing_action(args):
    print("\n".join(timing_lines(parse_report(args.report))))
    return 0


def files_action(args):
    print("\n".join(select_files(args.globs, load_speed(args.speed_file), Path.cwd())))
    return 0


def run_action(args):
    return run_limited(args.command, load_speed(args.speed_file))


def shared_state_action(args):
    failures = sharing_state(args.serial, args.parallel, args.runs)
    if not failures:
        print(f"No test shares state: none failed side by side in {args.runs} runs.")
        return 0
    print(f"Tests that share state (they pass alone and fail side by side, in {args.runs} runs):")
    for name, count in failures.most_common():
        print(f"  failed in {count} of {args.runs}  {name}")
    return 1


def parser():
    root = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    actions = root.add_subparsers(dest="action_name", required=True)

    timing = actions.add_parser("timing", help="list every test's time, slowest first")
    timing.add_argument("report")
    timing.set_defaults(action=timing_action)

    files = actions.add_parser("files", help="list test files, leaving out the slow ones")
    files.add_argument("--speed-file", required=True)
    files.add_argument("globs", nargs="+")
    files.set_defaults(action=files_action)

    run = actions.add_parser("run", help="run the commands, fail past the limit")
    run.add_argument("--speed-file", required=True)
    run.add_argument("--command", action="append", required=True)
    run.set_defaults(action=run_action)

    shared = actions.add_parser("shared-state", help="find tests that share state")
    shared.add_argument("--serial", required=True)
    shared.add_argument("--parallel", required=True)
    shared.add_argument("--runs", type=int, default=3)
    shared.set_defaults(action=shared_state_action)
    return root


if __name__ == "__main__":
    sys.exit(main())
