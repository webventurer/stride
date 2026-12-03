"""Leave the slow files out of the everyday pytest run; FAST_TESTS_ALL runs them."""

import os
from pathlib import Path

import fast_tests

SPEED_FILE = Path(__file__).parent / "test" / "test-speed.json"


def pytest_collection_modifyitems(config, items):
    if os.environ.get(fast_tests.ALL_ENV):
        return
    slow = fast_tests.slow_paths(fast_tests.load_speed(SPEED_FILE), config.rootpath)
    left_out = [item for item in items if item.path.resolve() in slow]
    config.hook.pytest_deselected(items=left_out)
    items[:] = [item for item in items if item not in left_out]
