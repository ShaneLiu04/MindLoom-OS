"""Taking turns with a desktop: a nod, an interruption, a return, a change of mind and an undo. Speech only."""
import os

from playwright.sync_api import expect
from voice import CHECK, perform, project

LINES = {
    "ask": ("星舟项目怎么样", "How is Xingzhou doing?"),
    "nod": ("对，好的", "Right, OK."),
    "why": ("等等，九月为什么降了", "Wait, why did September drop?"),
    "on": ("继续", "Continue."),
    "note": ("记到画布，长文档召回需要复核", "Note on the board: long-document recall needs review."),
    "yes": ("确认", "Yes, confirm."),
    "undo": ("撤销", "Undo that."),
    "stop": ("等一下", "Hold on."),
}


def scene(talk, source):
    page = talk.page
    cards = lambda: len(talk.api("/api/board")["cards"])
    talk.begin("Press F9 once. From here on, only speech.", "按一次 F9，接下来全程只用说。")
    talk.say("ask")
    assert talk.since("surface appears after speech starts", "talk:surface") < talk.length * 1000
    first = talk.turn
    talk.hear(0)
    talk.times["reply begins after the question ends"] = page.evaluate("stage.since('talk:voice')") - round(talk.length * 1000)
    talk.hear(1)
    talk.say("nod")
    talk.since("voice lowered after a nod", "talk:duck")
    talk.turn = first
    talk.hear(2)
    assert page.locator(".cut").count() == 0 and page.locator(".you").count() == 1, "a nod interrupted the reply"
    talk.note("A nod is not an interruption. The voice dips, then carries on.", "附和不算打断：声音压低一下，接着讲。")
    page.wait_for_timeout(900)
    talk.say("why")
    talk.since("voice lowered after interruption", "talk:duck")
    talk.since("reply stopped after interruption", "talk:interrupt")
    talk.hear(1)
    talk.note("Same month, another file. It claims no cause.", "同一个月，另一份文件。它不说这就是原因。")
    talk.quiet()
    talk.say("on")
    talk.turn = first
    talk.hear(2)
    talk.note("Back to the sentence you cut off.", "回到刚才被打断的那一句。")
    expect(page.locator(".cut")).to_have_count(0)
    talk.quiet()
    if CHECK:  # a touched file is read again; the conversation waits for it and keeps its thread
        for path in source.rglob("*.*"):
            os.utime(path)
    talk.ask("note")
    assert cards() == 0, "the request itself changed the board"
    talk.note("It reads the draft back. Nothing is written yet.", "它把草稿念给你听，这时还没有写入。")
    talk.approve()
    assert cards() == 1
    talk.note("Written.", "写进去了。")
    talk.quiet()
    talk.ask("undo")
    talk.quiet()
    assert cards() == 0, "undo left the note on the board"
    talk.note("And taken back.", "也能收回来。")
    if CHECK:
        guards(talk)


def guards(talk):
    """Its own voice cannot approve a change, and a revoked source leaves the conversation."""
    page = talk.page
    talk.ask("note")
    talk.hear(1)
    page.evaluate("stage.speak('yes', 1)")  # overlaps the sentence that contains the word itself
    talk.quiet()
    assert talk.api("/api/board")["cards"] == [], "an echo approved a change"
    sources = talk.api("/api/canvas")["sources"]
    table = next(s["id"] for s in sources if s["name"].endswith("回归测试.csv"))
    talk.ask("ask")
    talk.say("stop")
    page.wait_for_function("() => document.querySelector('.cut')")
    talk.api("/api/canvas", {"action": "access", "id": table, "allowed": False})
    talk.ask("why")
    assert "69.8" not in talk.last.inner_text(), "a revoked source was read aloud"
    talk.quiet()
    print("PASS: echo cannot approve, revoked source is gone")


if __name__ == "__main__":
    perform("28-talk", LINES, project, scene, mind=True)
