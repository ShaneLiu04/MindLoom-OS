"""Something is handed over, changed halfway and finished while the conversation goes on. Every line of it has a source."""
import shutil

from playwright.sync_api import expect
from voice import ROOT, perform

LINES = {
    "do": ("把评审纪要和测试数据整理一下，看看哪里有风险，写成一页给老板", "Go through the review minutes and the test data, find the risks, and write one page for my boss."),
    "steer": ("先别管云帆，重点说延期", "Leave Yunfan out. Focus on the delay."),
    "aside": ("云帆怎么样了", "How is Yunfan doing?"),
    "open": ("看结果", "Show me the result."),
    "cite": ("第二条依据是什么", "What is the second point based on?"),
    "short": ("写短一点", "Make it shorter."),
    "keep": ("存到画布", "Keep it on the board."),
    "yes": ("确认", "Confirm."),
}


def scene(talk, source):
    page = talk.page
    talk.begin("Hand something over. A reading model on this computer does it in the background.", "把一件事交给它。本机的阅读模型在后台办，你可以接着说话。")
    talk.ask("do")
    expect(page.locator("#works .work")).to_be_visible()
    talk.quiet(1200)
    talk.ask("steer")
    expect(page.locator("#works strong")).to_contain_text("重点说延期")
    talk.quiet(700)
    talk.ask("aside")
    expect(page.locator("#works .work")).to_be_visible()
    talk.note("It answers about something else while the page is being written.", "一边写，一边回答别的问题。")
    talk.quiet()
    page.wait_for_function("() => performance.getEntriesByName('talk:news').length >= 1", timeout=240000)
    talk.note("Finished. It waits for a gap before saying so.", "办好了，等你说完话才告诉你。")
    page.wait_for_timeout(600)
    talk.quiet(600)
    talk.ask("open")
    lines = page.locator(".lines li")
    expect(lines.first).to_be_visible()
    assert "云帆" not in page.locator(".brief .lines").inner_text(), "what was set aside came back"
    assert lines.count() == page.locator(".lines li:has(.from button)").count(), "a sentence without a source"
    talk.note("Facts and judgements are marked apart, each with its file and row.", "事实和推断分开标，每一句都带文件和行号。")
    talk.quiet(1500)
    talk.ask("cite")
    talk.quiet(700)
    before = page.locator(".brief .lines").inner_text()
    talk.ask("short")
    page.wait_for_function("() => performance.getEntriesByName('talk:news').length >= 2", timeout=240000)
    page.wait_for_timeout(600)
    after = page.locator(".brief .lines").inner_text()
    assert len(after) < len(before), (len(before), len(after))
    talk.note("Only the wording changed, so nothing was read again.", "只改措辞，不用重新读资料。")
    talk.quiet(600)
    talk.ask("keep")
    talk.approve("yes")
    talk.note("Kept on the board, with its sources.", "连同出处一起写进画布。")
    talk.quiet(900)
    assert any("评审纪要" in c.get("text", "") for c in talk.api("/api/board")["cards"])


if __name__ == "__main__":
    perform("36-work", LINES, lambda target: shutil.copytree(ROOT / "agentic-os/reading-examples", target), scene, mind=True)
