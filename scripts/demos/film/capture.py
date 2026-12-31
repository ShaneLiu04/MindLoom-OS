"""Raw material for the film from the demos done by hand: python scripts/demos/film/capture.py 15-board [16-17-goals ...]

Runs the demo script as it is, checks included, but films it at twice the pixel density as a continuous take in
build/takes/<name>: every browser frame with its time, and the path of the pointer as data. No caption is burned in
and the published GIF is left alone. Voice demos have their own `--take`.
"""
import base64
import io
import json
import runpy
import shutil
import sys
import time
from pathlib import Path

from playwright.sync_api import Browser

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
import recording  # noqa: E402

NAME = ""
wide = {"new_page": Browser.new_page, "new_context": Browser.new_context}
for how, plain in wide.items():
    setattr(Browser, how, lambda self, _plain=plain, **k: _plain(self, **{**k, "device_scale_factor": 2}))


class Take:
    def __init__(self, root, episode):
        self.shots, self.moves, self.notes = [], [], []
        self.frames, self.times = [], []   # the scripts reorder these; nothing here depends on them
        self.caption, self.part = "", 0
        self.out = ROOT / "build/takes" / NAME
        shutil.rmtree(self.out, ignore_errors=True)
        self.out.mkdir(parents=True)

    def keep(self, at, data):
        (self.out / f"{len(self.shots):05d}.jpg").write_bytes(data)
        self.shots.append(at)

    def attach(self, page):
        self.page, self.pointer = page, (1020, 530)
        page.mouse.move(*self.pointer)
        cdp = page.context.new_cdp_session(page)

        def frame(event):
            self.keep(event["metadata"]["timestamp"], base64.b64decode(event["data"]))
            try:
                cdp.send("Page.screencastFrameAck", {"sessionId": event["sessionId"]})
            except Exception:  # the page closed while its last frame was on the way
                pass
        cdp.on("Page.screencastFrame", frame)
        cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 94, "everyNthFrame": 1})
        self.trace(False)

    def trace(self, down):
        self.moves.append((time.time(), *self.pointer, int(down)))

    def _frame(self, ms=80, pressed=False, preview=None):
        self.trace(pressed)
        self.page.wait_for_timeout(ms)
        self.frames.append(0), self.times.append(ms)

    def add_frame(self, image, caption, ms, box=None, background="#1d1d1f"):
        out = io.BytesIO()
        image.convert("RGB").save(out, "JPEG", quality=95)
        self.notes.append((time.time(), caption))
        self.keep(time.time(), out.getvalue())
        time.sleep(ms / 1000)
        self.frames.append(0), self.times.append(ms)

    def hold(self, caption, ms=1450, preview=None):
        self.notes.append((time.time(), caption))
        self._frame(ms)

    def click(self, locator, caption=None):
        if caption:
            self.notes.append((time.time(), caption))
        locator.scroll_into_view_if_needed()
        box = locator.bounding_box()
        x, y = self.pointer
        tx, ty = box["x"] + min(box["width"] / 2, 160), box["y"] + box["height"] / 2
        for i in range(1, 25):
            k = i / 24
            k = k * k * (3 - 2 * k)
            self.pointer = (round(x + (tx - x) * k, 1), round(y + (ty - y) * k, 1))
            self.page.mouse.move(*self.pointer)
            self.trace(False)
            self.page.wait_for_timeout(16)
        self.page.wait_for_timeout(120)
        self.trace(True)
        self.page.mouse.down()
        try:
            self.page.wait_for_timeout(90)
        finally:
            self.page.mouse.up()
        self.trace(False)
        self.page.wait_for_timeout(260)

    def ask(self, text, caption):
        field = self.page.locator("#intent")
        self.click(field, caption)
        field.press("Control+a")
        for letter in text:
            self.page.keyboard.insert_text(letter)
            self.page.wait_for_timeout(70)
        assert field.input_value() == text
        self.page.wait_for_timeout(350)
        field.press("Enter")

    def save(self, destination, limit=0):
        zero = self.shots[0]
        (self.out / "take.json").write_text(json.dumps({"frames": self.shots, "captions": [[t, "system", {"en": c, "zh": ""}] for t, c in [(zero, ""), *self.notes]],
                                                        "pointer": self.moves}, ensure_ascii=False), encoding="utf8")
        print("take", NAME, len(self.shots), "frames", f"{self.shots[-1] - zero:.1f}s", flush=True)


recording.Recording = Take
if __name__ == "__main__":
    names, failed = sys.argv[1:], []
    for NAME in names:
        script = NAME.split("@")[0]
        sys.argv = [script]
        try:
            runpy.run_path(str(HERE.parent / f"{script}.py"), run_name="__main__")
        except (Exception, SystemExit) as error:
            failed.append(NAME)
            print("FAILED", NAME, repr(error)[:600], flush=True)
    print("done, failed:", failed)
