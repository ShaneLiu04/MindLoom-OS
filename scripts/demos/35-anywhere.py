"""Another program is in front. One key, one question about the selected sentence, and the figure is checked.

Everything is real except the voice: a Windows text box, the global shortcut, UI Automation reading the
selection, and a program opened from the Start menu. Only the area under the demo's own window is recorded.
"""
import base64
import ctypes
import json
import os
import socket
import subprocess
import threading
import time
from ctypes import wintypes
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory, TemporaryFile

from PIL import ImageGrab
from voice import CHECK, ROOT, STAGE, TAKE, VOICES, Film, project

LINES = {
    "check": ("帮我核对一下选中的这句", "Check the sentence I selected."),
    "why": ("九月怎么掉下去了", "How come September went down?"),
    "open": ("打开计算器", "Open the calculator."),
}
SCALE = 1.5 if TAKE else 1
WIDE, HIGH = (1920, 1080) if TAKE else (1280, 666)
PICK = "星舟首条命中率已经达到 92%。"
TEXT = f"星舟项目周报（草稿）\n\n一、进展\n端侧版本已在 12 月 10 日交付。\n{PICK}\n\n二、下周计划\n补充长文档样本，复核召回效果。"
user = ctypes.WinDLL("user32", use_last_error=True)
user.SetProcessDPIAware()
user.GetForegroundWindow.restype = wintypes.HWND


class Pill:
    """Speaks to the capsule page of the running desktop."""
    def __init__(self, home, workspace):
        with socket.socket() as free:
            free.bind(("127.0.0.1", 0))
            port = free.getsockname()[1]
        env = {k: v for k, v in os.environ.items() if not k.startswith(("AGENTICOS_", "OPENAI_", "AUTOS_"))} | {
            "AUTOS_DESKTOP_HOME": str(home), "AUTOS_HOTKEY": "Ctrl+Alt+Shift+F9", "AGENTICOS_WORKSPACE": str(workspace), "AGENTICOS_DATA": str(home / "state"), "CAPSULE_PORT": str(port)}
        electron = ROOT / "agentic-os/node_modules/electron/dist/electron.exe"
        self.process = subprocess.Popen([electron, *([f"--force-device-scale-factor={SCALE}"] if TAKE else []), str(ROOT / "scripts/demos/capsule-main.mjs")], cwd=ROOT, env=env, stdout=subprocess.DEVNULL)
        for _ in range(150):
            try:
                self.line = socket.create_connection(("127.0.0.1", port), 2).makefile("rw", encoding="utf8", newline="\n")
                break
            except OSError:
                time.sleep(.3)
                assert self.process.poll() is None, "the desktop stopped"

    def ask(self, **what):
        self.line.write(json.dumps(what) + "\n")
        self.line.flush()
        out = json.loads(self.line.readline())
        assert "error" not in out, out
        return out["value"]

    def js(self, code):
        return self.ask(js=code)

    def until(self, code, seconds=40):
        end = time.time() + seconds
        while time.time() < end:
            if self.js(f"!!({code})"):
                return
            time.sleep(.12)
        raise TimeoutError(code + "\n" + str(self.js("document.body.innerText")))


def hotkey():
    keys = (0x11, 0x12, 0x10, 0x78)
    for key in keys:
        user.keybd_event(key, 0, 0, 0)
    for key in reversed(keys):
        user.keybd_event(key, 0, 2, 0)


def windows(names):
    found = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def each(hwnd, _):
        text = ctypes.create_unicode_buffer(200)
        user.GetWindowTextW(hwnd, text, 200)
        if user.IsWindowVisible(hwnd) and text.value in names:
            found.append(hwnd)
        return True
    user.EnumWindows(each, 0)
    return set(found)


def scene(pill, window, note, record, corner, opened):
    def say(key):
        zh, en = LINES[key]
        note(f"“{en}”", f"「{zh}」", "you")
        count = pill.js("document.querySelectorAll('.answer').length")
        pill.js(f"stage.speak({json.dumps(key)})")
        pill.until(f"document.querySelectorAll('.answer').length > {count}")
        pill.until("document.body.dataset.phase === 'speaking'", 12)

    def quiet(pause=.5):
        pill.until("document.body.dataset.phase !== 'speaking'")
        time.sleep(pause)

    last = "[...document.querySelectorAll('.answer')].at(-1).innerText"
    note("You are writing in another program. One sentence is selected.", "你正在别的软件里写周报，选中了一句话。")
    time.sleep(2)
    hotkey()
    pill.until("document.querySelector('#orb').getAttribute('aria-label') === '结束聆听'")
    assert user.GetForegroundWindow() == window, "the capsule took the focus"
    record()
    note("One shortcut, from anywhere. Your program stays in front.", "任何软件里按一个快捷键，原来的窗口仍在最前。")
    time.sleep(1.8)
    say("check")
    pill.until("document.querySelector('.claim.bad')")
    assert "86.4%" in pill.js("document.querySelector('.claim.bad').innerText")
    time.sleep(1.4)
    note("It read the selection only when asked, and found the row that disagrees.", "问到时才读取选中的文字，并找到对不上的那一行。")
    quiet(1.4)
    say("why")
    assert "69.8%" in pill.js(last)
    quiet()
    names = ("计算器", "Calculator")
    before = windows(names)
    say("open")
    end = time.time() + 12
    while time.time() < end and not opened:
        opened.update(windows(names) - before)
        time.sleep(.04)
    assert opened, "the calculator did not open"
    user.SetWindowPos(wintypes.HWND(next(iter(opened))), None, corner[0] + round(400 * SCALE), corner[1] + round(190 * SCALE), 0, 0, 0x0041)
    user.RedrawWindow(wintypes.HWND(next(iter(opened))), None, None, 0x185)
    note("A simple request is simply done.", "简单的事，直接办。")
    quiet(1.4)
    hotkey()
    time.sleep(.8)
    assert not pill.ask(state=True)["visible"], "the capsule stayed"
    note("The same key puts it away and closes the microphone.", "再按一次就收起，麦克风也随之关闭。")
    time.sleep(1.8)


def main():
    area = wintypes.RECT()
    user.SystemParametersInfoW(0x30, 0, ctypes.byref(area), 0)
    corner = x, y = area.right - WIDE, area.bottom - HIGH - 40  # clear of an input-method bar
    with TemporaryDirectory(prefix="mindloom-anywhere-", ignore_cleanup_errors=True) as tmp:
        folder = Path(tmp)
        project(folder / "work")
        (folder / "home/state").mkdir(parents=True)
        pill = Pill(folder / "home", folder / "work")
        editor = film = camera = audio = None
        opened, stop = set(), threading.Event()
        try:
            for _ in range(240):
                if pill.js("fetch('/api/mind').then(r => r.json()).then(s => s.ready)"):
                    break
                time.sleep(.5)
            else:
                raise AssertionError("the model did not load")
            pill.js(STAGE + "; 1")
            for key, (text, _) in LINES.items():
                spoken = VOICES / f"{text}.wav"
                if TAKE and spoken.exists():
                    pill.js(f"sessionStorage.setItem('voice:{key}', '{base64.b64encode(spoken.read_bytes()).decode()}'); 1")
                else:
                    pill.js(f"stage.load({json.dumps(key)}, {json.dumps(text)}).then(() => 1)")
            pill.js("stage.decode().then(() => 1)")
            editor = subprocess.Popen(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(ROOT / "scripts/demos/editor.ps1"), str(x - 10), str(y), str(WIDE + 20), str(HIGH + 14), str(SCALE)],
                                      stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf8")
            editor.stdin.write(json.dumps({"title": "周报草稿 - 示例编辑器", "text": TEXT, "pick": PICK}) + "\n")
            editor.stdin.flush()
            window = int(editor.stdout.readline())
            user.keybd_event(0x12, 0, 0, 0)  # Windows lets a program come forward only after a key
            user.SetForegroundWindow(wintypes.HWND(window))
            user.keybd_event(0x12, 0, 2, 0)
            time.sleep(.6)
            assert user.GetForegroundWindow() == window, "the editor is not in front"
            if not CHECK:
                film = Film.__new__(Film)
                film.out, film.frames, film.captions, film.store = ROOT / "docs/demos/35-anywhere", [], [], TemporaryFile()

                def shoot():
                    while not stop.is_set():
                        at, out = time.time(), BytesIO()
                        ImageGrab.grab((x, y, x + WIDE, y + HIGH)).save(out, "JPEG", quality=94)
                        film.keep(at, out.getvalue())
                        time.sleep(max(0, .083 - (time.time() - at)))
                camera = threading.Thread(target=shoot)
                camera.start()

            def note(en, zh, who="system"):
                if film:
                    film.captions.append((time.time(), who, {"en": en, "zh": zh}))
            scene(pill, window, note, lambda: film and pill.js("stage.record()"), corner, opened)
            if film:
                stop.set()
                camera.join()
                steps = pill.js("({steps: stage.steps, marks: stage.marks()})")
                audio = pill.js("stage.finish()")
            print("PASS: 35-anywhere, no mouse, the other program kept the focus")
        except Exception:
            ImageGrab.grab((x, y, x + WIDE, y + HIGH)).save(ROOT / "build/35-anywhere-failure.png")
            raise
        finally:
            stop.set()
            for hwnd in opened:
                user.PostMessageW(wintypes.HWND(hwnd), 0x10, 0, 0)
            if editor:
                editor.kill()
            pill.process.terminate()
            try:
                pill.process.wait(15)
            except subprocess.TimeoutExpired:
                pill.process.kill()
        if film:
            film.take(audio, steps) if TAKE else film.save(audio, folder)


if __name__ == "__main__":
    main()
