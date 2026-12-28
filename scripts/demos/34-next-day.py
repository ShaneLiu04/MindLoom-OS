"""The next day: the same pages, the unconfirmed note, and what changed since. Yesterday's session ran on a clock set back 24 hours."""
from playwright.sync_api import expect
from voice import footage, perform, project

LINES = {
    "back": ("昨天做到一半的那个接着弄", "Pick up what I left half done yesterday."),
    "yes": ("确认", "Yes, confirm."),
    "diff": ("和昨天那版比一下", "Compare it with yesterday's version."),
    "why": ("九月怎么回事", "What about September?"),
    "page": ("第一页换成表格", "Make page one a table."),
}


def earlier(talk, source):
    talk.ready()
    for line in ("把星舟半年进展做成三页汇报，加上树林那段视频", "第二页换成表格", "记一下，周五前请王工过一遍"):
        answer = talk.say(line)
        assert answer.get("understood"), line
    assert answer["proposal"]["kind"] == "note"


def shut(source):
    """Overnight, someone corrects two rows."""
    table = next(source.rglob("回归测试.csv"))
    table.write_text(table.read_text(encoding="utf8").replace("86.4", "88.9").replace("69.8", "70.4"), encoding="utf8")


def scene(talk, source):
    page = talk.page
    talk.begin("Yesterday you stopped halfway, and the desktop was shut down.", "昨天做到一半，电脑关了。今天按 F9。")
    talk.ask("back")
    expect(page.locator(".thumb")).to_have_count(3)
    expect(page.locator(".thumb .sheet").nth(1).locator("table")).to_have_count(1)
    expect(page.locator(".thumb .sheet").first).to_contain_text("88.9%")
    expect(talk.last).to_contain_text("昨天")
    talk.note("Same pages, same order. The figures are already today's.", "还是那几页、那个顺序，数字已经是今天的。")
    talk.hear(3)
    talk.note("The note you never confirmed is still waiting.", "昨天没确认的那条笔记，还在等你。")
    talk.approve()
    assert [c["type"] for c in talk.api("/api/board")["cards"]] == ["note"]
    talk.quiet()
    talk.ask("diff")
    expect(page.locator(".diff .moved")).to_have_count(2)
    talk.hear(1)
    talk.note("Two rows were corrected overnight. Both versions, side by side.", "夜里有两行被改过，新旧两版并排放着。")
    talk.quiet(700)
    talk.ask("why")
    expect(talk.last).to_contain_text("70.4%")
    talk.quiet()
    talk.ask("page")
    expect(page.locator(".stage table")).to_be_visible()
    expect(page.locator(".thumb")).to_have_count(3)
    talk.note("And back to the report, where you left it.", "再回到汇报，接着改。")
    talk.quiet(900)


if __name__ == "__main__":
    perform("34-next-day", LINES, lambda target: (project(target), footage(target)), scene, media=5, mind=True, earlier=earlier, shut=shut, theme="dark")
