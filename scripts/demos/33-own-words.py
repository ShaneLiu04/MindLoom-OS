"""The same requests, said the way people say them. A local model decides what was meant and asks when it cannot."""
from playwright.sync_api import expect
from voice import footage, perform, project

LINES = {
    "show": ("给我讲讲星舟这个项目", "Tell me about this Xingzhou project."),
    "drop": ("九月怎么掉下去了", "How come September went down?"),
    "gap": ("九月跟表现最好的那个月差多少", "How far is September from the best month?"),
    "vague": ("比一下", "Compare."),
    "pick": ("最高和最低", "Highest and lowest."),
    "watch": ("要是掉到九十以下就跟我说", "If it falls under ninety, let me know."),
    "yes": ("确认", "Yes, confirm."),
    "coat": ("谁提过要带外套来着", "Who was it that mentioned bringing a coat?"),
}


def scene(talk, source):
    page = talk.page
    understood = page.locator(".understood").last
    talk.begin("None of these are commands. A local model works out what is meant.", "下面没有一句是口令，都由本机模型判断意思。")
    talk.say("show")
    talk.hear(1)
    expect(page.locator("#surface polyline")).to_have_count(1)
    talk.note("Its reading of your words is shown in blue, with the time it took.", "它怎么理解、用了多久，都用蓝字写出来。")
    page.wait_for_timeout(1500)
    talk.ask("drop")
    expect(understood).to_contain_text("9 月")
    expect(talk.last).to_contain_text("69.8%")
    talk.hear(1)
    talk.ask("gap")
    expect(page.locator(".compare .delta")).to_contain_text("16.6")
    talk.quiet()
    talk.ask("vague")
    expect(page.locator(".next.choose button")).not_to_have_count(0)
    talk.note("Two readings are possible, so it asks instead of guessing.", "有不止一种理解，它就反问，不去猜。")
    talk.quiet(700)
    talk.ask("pick")
    expect(page.locator(".compare .side")).to_have_count(2)
    talk.quiet()
    talk.ask("watch")
    assert talk.api("/api/goals")["goals"] == [], "a goal started before it was confirmed"
    expect(page.locator(".proposal pre").last).to_contain_text("低于90%")
    talk.note("The model can propose a change. It cannot say yes for you.", "模型可以提出改动，但不能替你确认。")
    talk.approve()
    talk.quiet()
    talk.ask("coat")
    expect(page.locator(".badge")).to_contain_text("说到了")
    talk.hear(1)
    talk.note("Found by what was said in the film.", "按影片里说过的话找到。")
    talk.quiet()


if __name__ == "__main__":
    perform("33-own-words", LINES, lambda target: (project(target), footage(target)), scene, media=5, mind=True)
