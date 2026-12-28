"""Interactive Windows smoke test. Record only the demo Notepad and MindLoom windows."""
import ctypes
import os
from pathlib import Path
from queue import Queue, Empty
import shutil
import subprocess
import sys
import tempfile
import threading
import time

from PIL import Image, ImageGrab
from recording import Recording
import win32api
import win32con as wc
import win32gui as gui
import win32process

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "agentic-os"
GIF = ROOT / "docs/demos/02-intent.gif"
user = ctypes.windll.user32
user.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))


def wait(check, description, seconds=8):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        value = check()
        if value:
            return value
        time.sleep(.05)
    raise RuntimeError(f"Timeout: {description}")


def belongs(hwnd, proc):
    if getattr(proc, "hwnd", None):
        return hwnd == proc.hwnd
    return hwnd and win32process.GetWindowThreadProcessId(hwnd)[1] == proc.pid


def window(proc, kind):
    found = []
    gui.EnumWindows(lambda h, _: found.append(h) if belongs(h, proc) and
                    gui.IsWindowVisible(h) and gui.GetClassName(h) == kind else None, None)
    return found[0] if found else None


def press(hwnd, *keys):
    if gui.GetForegroundWindow() != hwnd:
        raise RuntimeError("Focus moved away from demo; input aborted")
    for key in keys:
        win32api.keybd_event(key, win32api.MapVirtualKey(key, 0), 0, 0)
    for key in reversed(keys):
        win32api.keybd_event(key, win32api.MapVirtualKey(key, 0), wc.KEYEVENTF_KEYUP, 0)


def run(folder, host, desktop, source):
    events = Queue()

    def read_events():
        for line in desktop.stdout:
            if line.startswith("AUTOS:"):
                print(line.strip(),flush=True)
                events.put(line.strip()[6:])

    threading.Thread(target=read_events, daemon=True).start()

    def expect(event):
        try:
            value = events.get(timeout=10)
        except Empty:
            raise RuntimeError(f"No {event} event; Electron exit: {desktop.poll()}") from None
        assert value == event, (event, value)

    notepad = wait(lambda: window(host, "Notepad"), "demo Notepad")
    ready=events.get(timeout=10)
    assert ready in ("ready:Ctrl+Alt+J","ready:Ctrl+Alt+K"),ready
    hotkey=ready.split(':')[1]
    work = win32api.GetMonitorInfo(win32api.MonitorFromPoint(win32api.GetCursorPos(), 2))["Work"]
    x, y, right, bottom = work
    dpi = user.GetDpiForWindow(notepad) / 96
    width = min(right-x, round(1280*dpi))
    height = min(bottom-y, round(720*dpi))
    x += (right-x-width)//2
    y += (bottom-y-height)//2
    gui.ShowWindow(notepad, wc.SW_RESTORE)
    gui.SetWindowPos(notepad, wc.HWND_TOP, x, y, width, height, wc.SWP_SHOWWINDOW)
    # Windows may deny foreground activation from a background test runner.
    # Never type into the previous window; let the owner activate the demo instead.
    if gui.GetForegroundWindow() != notepad and not user.SetForegroundWindow(notepad):
        print("请点击演示用的「杭州.md」记事本窗口。", flush=True)
    wait(lambda: gui.GetForegroundWindow() == notepad, "Notepad foreground")
    movie = Recording(folder, "02")

    def capture(active, ms, key, caption):
        time.sleep(.32)
        if gui.GetForegroundWindow() != active:
            raise RuntimeError("Unrelated window in foreground")
        # PrintWindow only the two owned windows; never take a full desktop screenshot.
        base = ImageGrab.grab(window=notepad).convert("RGB")
        if active != notepad:
            assert belongs(active, desktop) and gui.GetClassName(active) == "Chrome_WidgetWin_1"
            panel = ImageGrab.grab(window=active).convert("RGB")
            if panel.getextrema()[0][1] <= 100:
                panel = ImageGrab.grab(bbox=gui.GetWindowRect(active)).convert("RGB")
            assert panel.getextrema()[0][1] > 100, "Blank Electron window"
            px, py = gui.ClientToScreen(active, (0,0))
            nx, ny = gui.ClientToScreen(notepad, (0,0))
            base.paste(panel, (px-nx, py-ny))
        canvas = Image.new("RGB", (1280,666), "#0c2034")
        base.thumbnail((1260,632), Image.Resampling.LANCZOS)
        canvas.paste(base, ((1280-base.width)//2, (666-base.height)//2))
        movie.add_frame(canvas, f"{key}  ·  {caption}", ms)

    def invoke():
        press(notepad, wc.VK_CONTROL, wc.VK_MENU, ord(hotkey[-1]))
        expect("shown:"+hotkey)
        hwnd = wait(lambda: window(desktop, "Chrome_WidgetWin_1"), "intent panel")
        wait(lambda: gui.GetForegroundWindow() == hwnd, "panel focus")
        return hwnd

    def choose(cancel=False):
        press(panel, wc.VK_CONTROL, ord("O"))
        picker = wait(lambda: window(desktop, "#32770"), "native picker")
        wait(lambda: gui.GetForegroundWindow() == picker, "picker focus")
        if cancel:
            press(picker, wc.VK_ESCAPE)
            expect("cancelled")
        else:
            def filename_field():
                fields = []
                gui.EnumChildWindows(picker, lambda h, _: fields.append(h)
                                     if gui.GetClassName(h) == 'Edit' and gui.IsWindowVisible(h)
                                     and gui.GetClassName(gui.GetParent(h)) == 'ComboBox' else None, None)
                return fields[0] if len(fields) == 1 else None
            field = wait(filename_field, "file name input")
            gui.SendMessage(field, wc.WM_SETTEXT, 0, str(source))
            gui.PostMessage(gui.GetDlgItem(picker, wc.IDOK), wc.BM_CLICK, 0, 0)
            expect("authorized")
        wait(lambda: gui.GetForegroundWindow() == panel, "return from file dialog")

    def back():
        press(panel, wc.VK_ESCAPE)
        expect("hidden")
        wait(lambda: gui.GetForegroundWindow() == notepad, "return to Notepad")

    capture(notepad, 1450, "Notepad", "Can I afford this trip? I already have the plan open.")
    panel = invoke()
    capture(panel, 1500, hotkey, "Bring up MindLoom. It hasn’t read the document.")
    choose(cancel=True)
    capture(panel, 1250, "Ctrl + O  /  Esc", "Cancel the file picker. Nothing is shared.")
    choose()
    capture(panel, 1450, "Ctrl + O", "Choose just the trip plan. The system picker is omitted.")
    for number, caption in enumerate(["Read the original without editing it.", "Find the tea village on line 5.",
                                       "The ¥3,400 trip is ¥400 over my limit."], 1):
        number = str(number)
        press(panel, wc.VK_MENU, ord(number))
        expect("L"+number)
        capture(panel, 2600 if number == "3" else 1650, "Alt + "+number, caption)
    if "--preview" in sys.argv:
        shutil.copyfile(movie.frames[-1], Path(tempfile.gettempdir()) / "autos-a02-preview.png")
    press(panel,wc.VK_CONTROL,ord('A'))
    # A CJK input method may use the first space to commit the Latin word.
    for char in "actually  3600":
        press(panel,wc.VK_SPACE if char==' ' else ord(char.upper()))
    capture(panel,1350,"Actually 3600","Correct just the limit. No need to restate the question.")
    if "--preview" in sys.argv:
        shutil.copyfile(movie.frames[-1], Path(tempfile.gettempdir()) / "autos-a02-input.png")
    press(panel,wc.VK_RETURN)
    expect("L3")
    capture(panel,2200,"Enter","With a ¥3,600 cap, I have ¥200 left. No model call.")
    back()
    capture(notepad, 1350, "Esc", "Back to the same Notepad window. File access ends.")
    panel = invoke()
    capture(panel, 1350, hotkey, "Reopen the panel. The previous context is gone.")
    choose(cancel=True)
    capture(panel, 1300, "Ctrl + O  /  Esc", "MindLoom asks me to choose a file again, with no previous grant.")
    back()
    capture(notepad, 1300, "Esc", "My original plan is unchanged.")
    assert source.read_bytes() == (APP / "examples" / "杭州.md").read_bytes()
    GIF.parent.mkdir(exist_ok=True)
    movie.save(GIF)


def main():
    electron = APP / "node_modules/electron/dist/electron.exe"
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
        folder = Path(temp)
        source = folder / "杭州.md"
        shutil.copyfile(APP / "examples" / source.name, source)
        desktop = subprocess.Popen([electron, "--disable-gpu", f"--user-data-dir={folder / 'profile'}",
                                    "desktop/main.js", "--background", "--trace-actions"],
                                   cwd=APP, env=dict(os.environ, AUTOS_HOTKEY="Ctrl+Alt+J"),
                                   stdout=subprocess.PIPE, encoding="utf-8", errors="replace")
        def notepads():
            found = []
            gui.EnumWindows(lambda h, _: found.append(h) if gui.IsWindowVisible(h) and
                            gui.GetClassName(h) == "Notepad" and source.name in gui.GetWindowText(h) else None, None)
            return found
        before = set(notepads())
        host = subprocess.Popen(["notepad.exe", str(source)])
        hwnd = None
        try:
            hwnd = wait(lambda: next((h for h in notepads() if h not in before), None),
                        "demo Notepad", seconds=15)
            proxy = type("Host", (), {"pid": win32process.GetWindowThreadProcessId(hwnd)[1], "hwnd": hwnd,
                                      "poll": lambda self: None, "terminate": lambda self: None})()
            run(folder, proxy, desktop, source)
        finally:
            if hwnd:
                gui.PostMessage(hwnd, wc.WM_CLOSE, 0, 0)
            if host.poll() is None:
                host.terminate()
            if desktop.poll() is None:
                desktop.terminate()
            try:
                desktop.wait(timeout=5)
            except Exception:
                desktop.kill()


if __name__ == "__main__":
    main()
