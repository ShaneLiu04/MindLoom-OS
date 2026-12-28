"""Capture every system page from an isolated sample workspace, in either theme.

python scripts/shots.py OUT [--theme light|dark] [--width 1280] [--only board,goals] [--web]
"""
import argparse
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SERVICE = """
import {createAppServer} from './agentic-os/server/index.js';
const app=createAppServer({system:true,isolated:true,desktop:process.argv[3]==='native',media:false,
  workspaceDir:process.argv[1],dataDir:process.argv[2],llmOptions:{offline:true}});
app.server.listen(0,'127.0.0.1',async()=>{await app.space.scanning;console.log(app.server.address().port);});
"""
PAGES = ["home", "talk", "canvas", "board", "history", "goals", "activity", "studio",
         "extensions", "loop", "control", "autos", "tasks"]


def settle(page, ms=900):
    page.wait_for_timeout(ms)


def seed(page, url):
    """Give the pages real content using the same controls a user would."""
    page.goto(url + "/board.html")
    expect(page.locator("#new")).to_be_enabled()
    page.fill("#intent", "分析星舟项目进展")
    page.press("#intent", "Enter")
    page.locator("#accept").click()
    expect(page.locator("#cards article").first).to_be_visible()
    page.click("#new")
    page.fill("#body", "发布评审：达到 90% 后再申请全量上线。")
    page.click("#save")
    expect(page.locator("article[data-type=note]")).to_be_visible()

    page.goto(url + "/goals.html#intent=" + "持续关注星舟项目首条命中率低于90%")
    try:
        page.locator("#start").click(timeout=5000)
        settle(page, 1500)
    except Exception as error:  # the page may ask for the command to be submitted first
        print("goal seed skipped:", str(error).splitlines()[0])

    page.goto(url + "/extensions.html")
    page.click("#example")
    try:
        page.locator("#accept").click(timeout=4000)
        settle(page, 800)
    except Exception as error:
        print("extension seed skipped:", str(error).splitlines()[0])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("out")
    parser.add_argument("--theme", default="light")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=800)
    parser.add_argument("--only", default="")
    parser.add_argument("--web", action="store_true")
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    wanted = args.only.split(",") if args.only else PAGES
    env = {k: v for k, v in os.environ.items() if not k.startswith(("AUTOS_", "AGENTICOS_", "OPENAI_", "OLLAMA_"))}
    with TemporaryDirectory(prefix="autos-shots-", ignore_cleanup_errors=True) as tmp, sync_playwright() as pw:
        source = Path(tmp) / "source"
        shutil.copytree(ROOT / "agentic-os/canvas-examples", source)
        server = subprocess.Popen(
            ["node", "--input-type=module", "-e", SERVICE, str(source), str(Path(tmp) / "data"),
             "web" if args.web else "native"], cwd=ROOT, env=env, stdout=subprocess.PIPE, text=True)
        browser = pw.chromium.launch(channel="chrome")
        try:
            url = f"http://127.0.0.1:{int(server.stdout.readline())}"
            page = browser.new_page(viewport={"width": args.width, "height": args.height}, color_scheme=args.theme)
            page.set_default_timeout(12000)
            problems = []
            page.on("pageerror", lambda e: problems.append(f"{page.url}: {e}"))
            page.on("console", lambda m: problems.append(f"{page.url}: {m.text}") if m.type == "error" else None)
            seed(page, url)
            for name in wanted:
                page.goto(url + ("/" if name == "home" else f"/{name}.html"))
                settle(page)
                if name == "canvas":
                    page.screenshot(path=out / "canvas-empty.png")
                    page.fill("#intent", "分析星舟项目进展")
                    page.press("#intent", "Enter")
                    expect(page.locator("#sections section").first).to_be_visible()
                    settle(page)
                if name == "talk":
                    for line in ["星舟项目怎么样", "九月为什么降了"]:
                        page.fill("#intent", line)
                        page.press("#intent", "Enter")
                        settle(page, 600)
                    page.locator(".dot").nth(3).evaluate("dot => dot.toggleAttribute('data-now', true)")
                    page.evaluate("document.activeElement.blur()")
                page.screenshot(path=out / f"{name}.png")
                wide = page.evaluate("document.documentElement.scrollWidth-innerWidth")
                if wide > 0:
                    problems.append(f"{name}: {wide}px horizontal overflow")
            page.goto(url)
            settle(page, 500)
            page.keyboard.press("Control+k")
            settle(page, 500)
            page.screenshot(path=out / "palette.png")
            print("\n".join(problems) or "no page errors, no overflow")
        finally:
            browser.close()
            server.terminate()
            server.wait(timeout=10)


if __name__ == "__main__":
    main()
