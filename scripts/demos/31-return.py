"""Coming back: a number changed while nobody was there. Hear it, keep the review, close the source. Speech only."""
from playwright.sync_api import expect
from voice import perform, project

LINES = {
    "back": ("有什么要我看的", "Is there anything I should see?"),
    "accept": ("写进画布", "Put it on the board."),
    "yes": ("确认", "Yes, confirm."),
    "board": ("看看画布", "Show me the board."),
    "close": ("收回回归测试的授权", "Take back access to the regression file."),
}


def before(talk, source):
    """A standing goal exists. The file changes while no page of the desktop is open."""
    page = talk.page
    series = next(s for s in talk.api("/api/goals")["series"] if s["project"] == "星舟")
    talk.api("/api/goals", {"action": "create", "key": series["key"], "sourceHash": series["hash"], "op": "lt", "limit": 85,
                            "days": 7, "budget": 5, "notify": False, "confirm": True})
    home = page.url
    talk.api("/api/canvas", {"action": "ask", "intent": "分析星舟项目进展"})
    page.goto("about:blank")
    table = next(source.rglob("回归测试.csv"))
    table.write_text(table.read_text(encoding="utf8").replace("86.4", "84.1"), encoding="utf8")
    page.wait_for_timeout(5000)
    page.goto(home)
    goal = talk.api("/api/goals")["goals"][0]
    assert goal["draft"] and goal["used"] == 1, goal
    assert talk.api("/api/board")["cards"] == []


def scene(talk, source):
    page = talk.page
    talk.begin("The desktop was closed when a number changed. Press F9.", "数字变化时，桌面是关着的。现在按 F9。")
    talk.ask("back")
    expect(page.locator(".change strong")).to_have_text("84.1%")
    talk.hear(1)
    talk.note("86.4 became 84.1 while you were away. One review is ready.", "你不在时，86.4 变成了 84.1，复核已经备好。")
    talk.quiet()
    talk.ask("accept")
    assert talk.api("/api/board")["cards"] == []
    talk.approve()
    talk.quiet()
    talk.ask("board")
    expect(page.locator(".card.note")).to_contain_text("84.1")
    talk.quiet()
    talk.ask("close")
    talk.note("Taking access away also works by voice. Giving it does not.", "收回授权可以口头完成，放开授权不行。")
    talk.approve()
    talk.quiet()
    expect(talk.last).to_contain_text("1 项持续关注已结束")
    allowed = {s["name"].split("/")[-1]: s["allowed"] for s in talk.api("/api/canvas")["sources"]}
    assert allowed["回归测试.csv"] is False
    assert talk.api("/api/goals")["goals"] == [], "the goal outlived its source"
    print("cards left:", [c["type"] for c in talk.api("/api/board")["cards"]])
    talk.note("The file is closed, and what relied on it has stopped.", "文件关上了，依赖它的工作也停了。")
    page.wait_for_timeout(900)


if __name__ == "__main__":
    perform("31-return", LINES, project, scene, before=before, mind=True)
