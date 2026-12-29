"""One sentence becomes a report: made, corrected and exported while talking. A local model understands every line."""
import subprocess
import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect
from voice import CHECK, footage, perform, project

LINES = {
    "make": ("把星舟半年进展做成三页汇报，加上树林那段视频", "Turn Xingzhou's half year into a three-page report, with that forest clip."),
    "table": ("第二页换成表格", "Make page two a table."),
    "short": ("第一页这句短一点", "Shorten the line on page one."),
    "add": ("再补一页原始依据", "Add a page with the original evidence."),
    "undo": ("撤销", "Undo."),
    "export": ("可以了，导出来吧", "That's it. Export it."),
}
OPEN = """$p=New-Object -ComObject PowerPoint.Application
$d=$p.Presentations.Open('{file}',-1,0,0); $d.Export('{out}','PNG',1280,720); $d.Close(); $p.Quit()"""


def in_powerpoint(file):
    """What PowerPoint itself makes of the file, or None where it is not installed."""
    if "POWERPNT" in subprocess.run(["tasklist"], capture_output=True, text=True, errors="replace").stdout:
        print("PowerPoint is already open and is left alone")  # COM would share, and then close, that window
        return None
    file = file.resolve()
    out = file.parent / "slides"
    run = subprocess.run(["powershell", "-NoProfile", "-Command", OPEN.format(file=file, out=out)], capture_output=True, timeout=90)
    slides = sorted(out.glob("*.PNG"), key=lambda p: int("".join(c for c in p.stem if c.isdigit()))) if out.exists() else []
    if not slides:
        print("PowerPoint did not open the file:", run.stderr[-300:].decode(errors="replace"))
        return None
    sheet = Image.new("RGB", (1280, 666), "#3a3a3e")
    for i, slide in enumerate(slides[:4]):
        sheet.paste(Image.open(slide).convert("RGB").resize((560, 315), Image.Resampling.LANCZOS), (66 + i % 2 * 588, 12 + i // 2 * 327))
    return sheet


def scene(talk, source):
    page = talk.page
    pages = page.locator(".thumb")
    looks = lambda: page.locator(".thumb .sheet").evaluate_all("nodes => nodes.map(n => n.innerText)")
    talk.begin("Press F9 once. A local model understands what follows.", "按一次 F9。接下来的每句话，都由本机模型理解。")
    talk.say("make")
    assert talk.since("pages appear after speech starts", "talk:surface") < talk.length * 1000
    talk.hear(1)
    expect(pages).to_have_count(3)
    expect(page.locator(".understood").last).to_contain_text("做汇报")
    talk.note("Each page is drawn from rows in your own files.", "每一页都由你文件里的数据行画出来。")
    talk.hear(3)
    talk.quiet()
    before = looks()
    talk.ask("table")
    expect(page.locator(".stage table")).to_be_visible()
    after = looks()
    assert after[0] == before[0] and after[2] == before[2] and after[1] != before[1], "another page moved"
    talk.note("Page two changed. The other two did not.", "只换了第二页，另外两页没动。")
    talk.quiet(900)
    talk.ask("short")
    expect(page.locator(".stage header em")).to_have_text("已改写")
    line = page.locator(".stage h3").inner_text()
    assert len(line) < len(before[0].split("\n")[1]) and "86.4%" in line, line
    talk.note("Shorter. A rewrite that altered a figure would be refused.", "变短了。改写只要动到数字，就不会被采用。")
    talk.quiet(900)
    talk.ask("add")
    expect(pages).to_have_count(4)
    talk.quiet()
    talk.ask("undo")
    expect(pages).to_have_count(3)
    talk.quiet()
    talk.ask("export")
    expect(page.locator(".proposal.file button")).to_be_focused()
    talk.note("Files leave only by hand: one press of Enter.", "文件要亲手放行：按一下回车。")
    talk.quiet(500)
    with page.expect_download() as download:
        page.keyboard.press("Enter")
    expect(page.locator(".proposal.file.done")).to_be_visible()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        file = Path(tmp) / "report.pptx"
        download.value.save_as(file)
        from pptx import Presentation
        slides = Presentation(file).slides
        assert len(slides) == 3 and any(s.has_chart for s in slides[0].shapes) and any(s.has_table for s in slides[1].shapes)
        sheet = in_powerpoint(file)
    page.wait_for_timeout(900)
    if sheet and not CHECK:
        talk.note("The exported file, opened in PowerPoint: a real chart, a real table.", "导出的文件在 PowerPoint 里打开：图表和表格都能继续改。")
        still = BytesIO()
        sheet.save(still, "JPEG", quality=93)
        talk.film.hold(still.getvalue(), 5)


if __name__ == "__main__":
    perform("32-report", LINES, lambda target: (project(target), footage(target)), scene, media=5, mind=True)
