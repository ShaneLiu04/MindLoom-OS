"""One take: a project question, a comparison, a standing goal, a piece of film and the board. Speech only."""
from playwright.sync_api import expect
from voice import perform, project, footage

LINES = {
    "ask": ("星舟项目怎么样", "How is Xingzhou doing?"),
    "why": ("等等，九月为什么降了", "Wait, why did September drop?"),
    "add": ("把云帆也放进来", "Bring Yunfan in too."),
    "pair": ("把九月和最高的比一下", "Compare September with the best month."),
    "watch": ("低于百分之九十就提醒我", "Tell me when it is under 90%."),
    "yes": ("确认", "Yes, confirm."),
    "film": ("树林里的视频说了什么", "What did they say in the forest video?"),
    "keep": ("把这段放进画布", "Put this clip on the board."),
    "note": ("记到画布，长文档召回需要复核", "Note on the board: long-document recall needs review."),
    "board": ("看看画布", "Show me the board."),
}


def scene(talk, source):
    page = talk.page
    talk.begin("Press F9 once. From here on, only speech.", "按一次 F9，接下来全程只用说。")
    talk.say("ask")
    early = talk.since("surface appears after speech starts", "talk:surface")
    assert early < talk.length * 1000
    talk.hear(1)
    talk.say("why")
    talk.since("voice lowered after interruption", "talk:duck")
    talk.since("reply stopped after interruption", "talk:interrupt")
    talk.hear(0)
    expect(talk.last).to_contain_text("69.8%")
    talk.note("It stops, and answers from the row itself.", "它停下来，用那一行数据回答。")
    talk.hear(2)
    talk.ask("add")
    expect(page.locator("#surface polyline")).to_have_count(2)
    talk.quiet()
    talk.ask("pair")
    expect(page.locator(".compare .delta")).to_have_text("+16.6")
    talk.quiet()
    talk.ask("watch")
    assert talk.api("/api/goals")["goals"] == [], "a goal started before it was confirmed"
    talk.note("It reads the request back and waits for a yes.", "它先念一遍，等你说「确认」。")
    talk.approve()
    assert len(talk.api("/api/goals")["goals"]) == 1
    talk.quiet()
    talk.say("film")
    talk.since("film appears after speech starts", "talk:surface")
    talk.hear(1)
    talk.note("The recording answers in its own voice.", "由原声来回答。")
    expect(page.locator(".words")).to_contain_text("图书馆")
    talk.quiet()
    talk.ask("keep")
    talk.approve()
    talk.quiet()
    talk.ask("note")
    talk.approve()
    talk.quiet()
    talk.ask("board")
    expect(page.locator(".card")).to_have_count(2)
    talk.note("Everything you kept, without leaving the conversation.", "留下的内容都在，全程没离开过对话。")
    talk.quiet(900)


if __name__ == "__main__":
    perform("30-voice", LINES, lambda target: (project(target), footage(target)), scene, media=5, mind=True)
