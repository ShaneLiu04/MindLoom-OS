"""The explainer film, music only: python scripts/demos/film/film.py [--at 3,9.5,20] [--only 8] [--publish]

film.html draws a frame for any moment; this script gathers the recordings, cuts the music and photographs every frame.
The footage is the product running: `--take` of 28-talk, 29-media, 32-report, 33-own-words, 34-next-day and 35-anywhere,
and capture.py for the demos done by hand. The figures shown on screen are read from the marks in those recordings.
In 28-talk the note is 「帮我记一下，周五前完成复测」, which the recogniser hears letter for letter. No voice reaches the mix: the recordings' sound is only used to draw the two lanes of the interruption scene.
Needs ffmpeg, build/fonts and the CC0 track named below.
"""
import argparse
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
TAKES = ROOT / "build/takes"
sys.path.insert(0, str(HERE.parent))
RATE, FPS = 48000, 60
BAR = 240 / 78
LENGTH = 68 * BAR + 4.3
# "Free Uplifting Music" by Seth_Makes_Sounds (CC0): 78 beats a minute, a quiet opening, a full part, a pause, a full part.
# Bars of the track, in the order the film uses them; the last stretch runs into the track's own ending.
PARTS = [(4, 8), (8, 20), (24, 32), (32, 48), (8, 24), (28, 32), (40, 52)]


def bar(n):
    return n * BAR


def read(name):
    data = json.loads((TAKES / name / "take.json").read_text(encoding="utf8"))
    data["zero"] = data["captions"][0][0]
    return data


def marks(data):
    """When each line was said, and when the system did what it did about it. Seconds into the recording."""
    zero, steps = data["zero"], data["steps"]
    said = {s["text"]: (s["began"] / 1000 - zero, s["ended"] / 1000 - zero) for s in steps["steps"] if s["action"] == "speak"}
    return said, [(m["mark"], m["at"] / 1000 - zero) for m in steps["marks"]]


def after(found, name, at):
    return next(t for n, t in found if n == name and t > at)


def gather(density):
    from voice import lane
    names = ["15-board", "16-17-goals", "12-13-history", "18-20-activity", "23-unified", "06-clip", "25-capabilities", "27-closed-loop",
             "28-talk", "29-media", "32-report", "33-own-words", "34-next-day", "35-anywhere"]
    takes = {n: read(n) for n in names}
    report, seen = marks(takes["32-report"])
    talk, heard = marks(takes["28-talk"])
    first = after(seen, "surface", report["make"][0]) - report["make"][0]
    lanes = {}
    for who in ("you", "autos"):
        t = takes["28-talk"]
        wave = lane(str(TAKES / "28-talk" / f"{who}.webm"), RATE)
        wave = np.concatenate([np.zeros(max(0, round((t["audio"][who] - t["zero"]) * RATE)), "float32"), wave])
        step = RATE // 50
        level = np.sqrt((wave[:len(wave) // step * step].reshape(-1, step) ** 2).mean(1))
        lanes[who] = np.round(np.clip(level / max(.01, np.percentile(level[level > .01], 92)), 0, 1), 3).tolist()
    why = talk["why"][0]
    tile = lambda x, y, w: [x, y, w, w * 460 / 550]
    return {
        "length": LENGTH, "density": density, "ppt": "../../../build/ppt.png",
        "times": {n: [round(f - t["zero"], 4) for f in t["frames"]] for n, t in takes.items()},
        "pointer": {n: [[round(p[0] - t["zero"], 3), *p[1:]] for p in t["pointer"]] for n, t in takes.items() if "pointer" in t},
        "voice": {"28-talk": lanes},
        "at": {
            "report": {"speak": report["make"][0], "end": report["make"][1], "answer": after(seen, "voice", report["make"][0]), "first": f"{first:.2f}", "firstRaw": first,
                       "page1": 19.0, "page2": 30.2, "page3": 36.6, "table": report["table"][0], "tabled": after(seen, "voice", report["table"][0]),
                       "short": report["short"][0], "shorted": after(seen, "voice", report["short"][0])},
            "talk": {"why": why, "whyVoice": after(heard, "voice", why), "duck": after(heard, "duck", why) - why, "stop": after(heard, "interrupt", why) - why,
                     "note": talk["note"][0], "noteVoice": after(heard, "voice", talk["note"][0]), "yes": talk["yes"][0], "undo": talk["undo"][0]},
            "any": [826, 302, 400, 104], "film": [468, 430, 222, 88], "goal": [557, 217, 216, 86], "loop": [752, 80, 246, 84],
            "more": {"board": {"cuts": [[0, 17.9, 20.2]], "view": tile(36, 10, 720)}, "history": {"cuts": [[0, 17.2, 22.0]], "view": tile(536, 30, 730)},
                     "activity": {"cuts": [[0, 28.6, 33.9]], "view": tile(530, 60, 724)}, "unified": {"cuts": [[0, 10.6, 16.6]], "view": tile(238, 0, 796)},
                     "clip": {"cuts": [[0, 4.4, 6.7], [2.5, 14.2, 19.1, 1.6]], "view": tile(230, 0, 796)}, "sdk": {"cuts": [[0, 8.6, 12.0]], "view": tile(530, 126, 640)}},
        },
    }


# ---- sound
def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "2", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "float32").reshape(-1, 2).astype("float64")


def score(music):
    """The track on the film's bars. Joins fall on a bar line and overlap for a moment, so nothing is heard of them."""
    size, song = round(LENGTH * RATE), decode(music)
    mix, at, lap = np.zeros((size, 2)), 0.0, round(.045 * RATE)
    for n, (a, b) in enumerate(PARTS):
        lead = lap if n else 0
        start = max(0, round((bar(a) - .038) * RATE) - lead)
        piece = song[start:round((bar(b) - .038) * RATE)].copy()
        if n:
            piece[:lap] *= np.sin(np.linspace(0, np.pi / 2, lap))[:, None]
        if n < len(PARTS) - 1:
            piece[-lap:] *= np.cos(np.linspace(0, np.pi / 2, lap))[:, None]
        i = round(at * RATE) - lead
        piece = piece[:size - i]
        mix[i:i + len(piece)] += piece
        at += bar(b - a)
    t = np.arange(size) / RATE
    # The opening and the pauses carry the explanation, so they are lifted a little; the ending fades with the picture.
    level = np.interp(t, [0, .8, bar(4) - .3, bar(4), bar(16) - .2, bar(16) + .2, bar(24) - .2, bar(24), bar(56) - .2, bar(56) + .2, bar(60) - .1, bar(60), LENGTH - 2.2, LENGTH],
                      [0, 1.9, 1.9, 1, 1, 1.9, 1.9, 1, 1, 1.9, 1.9, 1, 1, 0])
    return mix * level[:, None]


def touches(mix):
    """Small interface sounds under the things that move. All synthesised here."""
    rng = np.random.default_rng(5)

    def lay(at, x, gain, pan=0.0):
        i = round(at * RATE)
        x = x[:max(0, len(mix) - i)]
        mix[i:i + len(x)] += np.stack([x * gain * (1 - max(0, pan)), x * gain * (1 + min(0, pan))], 1)

    def tone(freq, length, decay, bend=0.0):
        s = np.arange(round(length * RATE)) / RATE
        return np.sin(2 * np.pi * (freq * s + bend * s * s)) * np.exp(-s * decay) * np.minimum(1, s / .004)

    def air(length, peak=.6):
        n = round(length * RATE)
        s, x = np.linspace(0, 1, n), rng.standard_normal(n + 64)
        x = np.convolve(x, np.hanning(64) / 32, "same")[:n]
        return x * np.where(s < peak, (s / peak) ** 2.4, ((1 - s) / (1 - peak)) ** 1.6)

    drop = tone(74, 1.4, 3.6, -14)
    for at, gain in ((bar(4), .32), (bar(24), .12), (bar(60), .24), (bar(66), .26)):
        lay(at, drop, gain)
    for b in (24, 32, 40, 47):                                       # into one part of the system
        lay(bar(b) + 1.45, air(1.5, .72), .1)
    for at in (bar(4) - .5, bar(6) - .25, bar(16) - .25, bar(56) - .25, bar(61) - .25, bar(64) - .25, bar(66) - .3):
        lay(at, air(.6), .06)
    knock = tone(520, .09, 60) + .4 * tone(1040, .09, 90)
    for i, at in enumerate((.9, 1.75, 2.6, 3.45, 4.3)):              # five windows
        lay(at, knock, .09, (i - 2) * .22)
    chime = tone(880, .5, 9) + .5 * tone(1320, .5, 11)
    for at in (2.9, 6.0, 8.3, 10.6, 13.2, 15.7, 18.0, 20.4):         # the system, layer by layer
        lay(bar(16) + at, chime, .05)
    for at in (.5, 2.3, 4.1, 5.9, 7.7):
        lay(bar(56) + at, chime, .055)
    pop = tone(640, .12, 34, 900)
    said = [bar(6) + .3, bar(6) + 14.7, bar(6) + 20.6, bar(27.2) + .1, bar(27.2) + 2.4, bar(28.8) + .1, bar(35.8) + .1, bar(38) + .1, bar(38) + 2.1,
            bar(41) + .1, bar(41) + 3.4, bar(41) + 5.3, bar(43.4) + .1, bar(50) + .1, bar(50) + 2.6]
    for at in said:
        lay(at, pop, .06)
    return mix


def finish(mix, out):
    mix.astype("float32").tofile(out)
    return out


# ---- what the README shows
PREVIEW = [(14.6, 17.2), (19.2, 23.2), (34.4, 37.6), (69.4, 71.6), (74.4, 76.6), (91.6, 94.2), (112.6, 115.2), (128.6, 131.4), (156.2, 159.2), (180.4, 183.8)]


def publish(film):
    """The film for docs/film, and a silent moving picture that plays by itself at the top of the README."""
    out = ROOT / "docs/film"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", film, "-c:v", "libx264", "-preset", "slower", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out / "mindloom.zh-CN.mp4"], check=True)
    pick = "+".join(f"between(t,{a},{b})" for a, b in PREVIEW)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", film, "-an", "-vf", f"select='{pick}',setpts=N/{FPS}/TB,fps=12,scale=1200:-2:flags=lanczos", "-c:v", "libwebp_anim", "-quality", "72", "-compression_level", "5", "-loop", "0", out / "mindloom.zh-CN.webp"], check=True)
    for p in sorted(out.iterdir()):
        print(p.name, f"{p.stat().st_size / 1e6:.1f}MB")


# ---- picture
def shoot(job):
    data, frames, target, still = job
    pipe = None if still else subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "10",
                                                "-threads", "2", "-pix_fmt", "yuv420p", str(target)], stdin=subprocess.PIPE)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--allow-file-access-from-files", "--force-color-profile=srgb"])
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=data["density"])
        wrong = []
        page.on("pageerror", lambda e: wrong.append(str(e)))
        page.goto((HERE / "film.html").as_uri())
        page.evaluate("d => begin(d)", data)
        for t in frames:
            page.evaluate("t => draw(t)", t)
            shot = page.screenshot(type="jpeg", quality=97)
            if still:
                (Path(target) / f"{t:06.2f}.jpg").write_bytes(shot)
            else:
                pipe.stdin.write(shot)
        browser.close()
        assert not wrong, wrong[:3]
    if pipe:
        pipe.stdin.close()
        assert pipe.wait() == 0
    return str(target)


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("--at", help="only photograph these seconds")
    ask.add_argument("--only", help="photograph these parts again and keep the rest")
    ask.add_argument("--mix", action="store_true", help="keep the picture, mix and join again")
    ask.add_argument("--out", type=Path, default=ROOT / "build/film3")
    ask.add_argument("--density", type=float, default=4 / 3, help="4/3 is 2560 by 1440")
    ask.add_argument("--music", type=Path, default=ROOT.parent / "ultrademo/scaffold/music/seth-makes-sounds-free-uplifting-music.mp3")
    ask.add_argument("--workers", type=int, default=6)
    ask.add_argument("--publish", action="store_true", help="put the finished film into docs/film")
    a = ask.parse_args()
    if a.publish:
        return publish(a.out / "film.mp4")
    a.out.mkdir(parents=True, exist_ok=True)
    data = gather(a.density)
    if a.at:
        times = [float(x) for x in a.at.split(",")]
        with ProcessPoolExecutor(min(4, len(times))) as pool:
            list(pool.map(shoot, [(data, times[i::4], a.out, True) for i in range(min(4, len(times)))]))
        return
    raw, total = finish(touches(score(a.music)), a.out / "mix.f32"), round(LENGTH * FPS)
    edges = np.linspace(0, total, 37).round().astype(int)
    jobs = [(data, [(i + .5) / FPS for i in range(lo, hi)], a.out / f"part-{k:02d}.mp4", False) for k, (lo, hi) in enumerate(zip(edges, edges[1:]))]
    again = [] if a.mix else [jobs[int(k)] for k in a.only.split(",")] if a.only else jobs
    with ProcessPoolExecutor(a.workers) as pool:
        for n, name in enumerate(pool.map(shoot, again), 1):
            print(n, "of", len(again), Path(name).name, flush=True)
    listing = a.out / "parts.txt"
    listing.write_text("".join(f"file '{Path(j[2]).name}'\n" for j in jobs), encoding="utf8")
    film = a.out / "film.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listing, "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", raw, "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", film], check=True)
    print(film, f"{LENGTH:.1f}s", f"{film.stat().st_size / 1e6:.1f}MB")


if __name__ == "__main__":
    main()
