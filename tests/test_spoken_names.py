"""Names already in the workspace repair what speech recognition misheard."""
import sys
from pathlib import Path

import pytest

pytest.importorskip("pypinyin")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "agentic-os/media"))
from stream_asr import restore_names  # noqa: E402

NAMES = ["星舟", "云帆"]


@pytest.mark.parametrize("heard,meant", [
    ("新周项目怎么样", "星舟项目怎么样"),
    ("新中项目怎么样", "星舟项目怎么样"),
    ("把云帆也放进来", "把云帆也放进来"),
    ("寄到画布", "寄到画布"),
    ("新品项目怎么样", "新品项目怎么样"),
    ("心中有数", "心中有数"),
])
def test_only_expected_names_are_repaired(heard, meant):
    assert restore_names(heard, NAMES) == meant


def test_two_possible_names_are_left_alone():
    assert restore_names("新中项目", ["星舟", "新筑"]) == "新中项目"
