"""Finding a moment in film by describing it, by what was said, and by another picture. Speech only."""
from playwright.sync_api import expect
from voice import perform, footage

LINES = {
    "scene": ("树林里的视频说了什么", "What did they say in the forest video?"),
    "next": ("下一段呢", "And the next shot?"),
    "word": ("谁提到了外套", "Who mentioned a coat?"),
    "photo": ("海边的灯塔照片", "The photo of the lighthouse by the sea."),
    "like": ("这张出现在哪段视频里", "Which video is this one in?"),
    "keep": ("把这段放进画布", "Put this clip on the board."),
    "yes": ("确认", "Yes, confirm."),
}


def scene(talk, source):
    page = talk.page
    playing = lambda a, b: page.wait_for_function(
        "([a,b]) => {const v=document.querySelector('.screen video');return v&&!v.muted&&!v.paused&&v.currentTime>=a&&v.currentTime<b}", arg=[a, b], polling=30)
    talk.begin("Press F9 once. The files are called C001, C002 and P001.", "按一次 F9。文件名只有 C001、C002、P001。")
    talk.say("scene")
    assert talk.since("film appears after speech starts", "talk:surface") < talk.length * 1000
    talk.times["length of that sentence"] = round(talk.length * 1000)
    talk.hear(0)
    expect(page.locator(".shot[data-active] time")).to_have_text("0:07")
    playing(7.9, 9.5)
    talk.note("Found by its picture. Then the recording answers for itself.", "凭画面找到，再由原声回答。")
    expect(page.locator(".words")).to_contain_text("图书馆")
    talk.quiet()
    talk.say("next")
    playing(14.8, 17.5)
    expect(page.locator(".words")).to_contain_text("音乐")
    page.wait_for_timeout(500)
    talk.say("word")
    page.wait_for_function("() => document.querySelector('.cut')")
    talk.times["film lowered after interruption"] = page.evaluate("stage.since('talk:duck')")
    talk.times["film stopped after interruption"] = page.evaluate("stage.since('talk:interrupt')")
    talk.hear(0)
    talk.note("Talking over the film stopped it. This match is in the speech.", "一开口，影片就停了。这次是按台词找到的。")
    expect(page.locator(".badge")).to_contain_text("说到了")
    playing(14.8, 18.5)
    talk.quiet()
    talk.ask("photo")
    expect(page.locator(".lead img")).to_be_visible()
    talk.quiet()
    talk.ask("like")
    expect(page.locator(".badge")).to_contain_text("画面相似")
    talk.hear(1)
    talk.note("A photo finds the film. It says a likeness is all it knows.", "用照片找到视频，并说明只是看着像。")
    talk.quiet()
    talk.ask("keep")
    expect(page.locator(".proposal pre")).to_contain_text("C002.mp4 0:00")
    assert talk.api("/api/board")["cards"] == []
    talk.approve()
    assert [c["type"] for c in talk.api("/api/board")["cards"]] == ["media"]
    talk.note("Kept as a time range in the original file.", "存下的是原文件里的一段时间，不是副本。")
    talk.quiet()


if __name__ == "__main__":
    perform("29-media", LINES, footage, scene, media=5, theme="dark", mind=True)
