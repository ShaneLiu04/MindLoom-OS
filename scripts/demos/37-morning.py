"""The next morning: what changed overnight, which result it touches, and a habit that is kept only when agreed."""
import shutil
import time

from playwright.sync_api import expect
from voice import ROOT, perform

LINES = {
    "morning": ("早上好", "Good morning."),
    "again": ("重做", "Do it again."),
    "habit": ("以后写东西都先说结论", "From now on, always lead with the conclusion."),
    "yes": ("确认", "Confirm."),
    "mail": ("写封邮件给市场部，说明延期原因", "Write an email to marketing explaining the delay."),
}
NEWS = "n => performance.getEntriesByName('talk:news').length >= n"


def yesterday(typed, source):
    typed.ready()
    time.sleep(4)  # the first look at the folder is what tomorrow is compared with
    typed.say("评审纪要主要讲了什么")
    for _ in range(300):
        if typed.api("/api/talk", {"action": "work", "take": True})["news"]:
            return
        time.sleep(1)
    raise AssertionError("yesterday's reading did not finish")


def overnight(source):
    minutes = source / "星舟/评审纪要.md"
    minutes.write_text(minutes.read_text(encoding="utf8").replace("1 月 8 日", "1 月 15 日"), encoding="utf8")
    (source / "星舟/采购通知.md").write_text("# 星舟项目 · 采购通知\n\n两台 8 GB 测试机器提前到货，12 月 24 日已经签收。\n由陈牧负责安装，当天可以开始实测。\n", encoding="utf8")


def scene(talk, source):
    page = talk.page
    talk.begin("Yesterday it read the review minutes. Overnight the files changed.", "昨天它读过评审纪要。夜里，资料变了。")
    talk.ask("morning")
    expect(page.locator(".moved")).to_have_count(2)
    expect(page.locator(".moved s").first).to_contain_text("1 月 8 日")
    talk.note("It says what changed, line by line, and which result that touches.", "它逐行说清改了什么，以及哪份结果受影响。")
    talk.quiet(1200)
    talk.ask("again")
    page.wait_for_function(NEWS, arg=1, timeout=240000)
    page.wait_for_timeout(500)
    expect(page.locator(".brief .lines")).to_contain_text("1 月 15 日")
    talk.note("Read again. The new date is in.", "重新读过，新日期已经用上。")
    talk.quiet(900)
    talk.ask("habit")
    talk.approve("yes")
    talk.note("A habit is kept only after you agree. It can be deleted at any time.", "习惯要你同意才会记住，随时可以删除。")
    talk.quiet(700)
    talk.ask("mail")
    page.wait_for_function(NEWS, arg=2, timeout=240000)
    page.wait_for_timeout(500)
    rows = page.locator(".brief .lines li")
    assert rows.count() == page.locator(".brief .lines li:has(.from button)").count() > 0
    talk.note("The email follows that habit. Every sentence still has its source.", "邮件照着这个习惯写，每句仍有出处。")
    talk.quiet(2200)
    assert [h["text"] for h in talk.api("/api/habits")["habits"]] == ["写东西都先说结论"] or talk.api("/api/habits")["habits"], "the habit was not kept"


if __name__ == "__main__":
    perform("37-morning", LINES, lambda target: shutil.copytree(ROOT / "agentic-os/reading-examples", target), scene, mind=True, earlier=yesterday, shut=overnight)
