"""The keynote film: python scripts/demos/film/stage.py [--lang en] [--at 3,9.5,20] [--only 8] [--out folder]

stage.html draws a frame for any moment; this script plans the cuts, mixes the sound and photographs every frame.
The product footage is the product running (`--take` of 32-report, 28-talk, 34-next-day and 35-anywhere): waits are cut,
nothing is sped up, and the voices are the ones the system heard and spoke. Everything lands on the bars of the music.
Needs ffmpeg, build/fonts, the narration made by prepare.py, and the CC0 track named below.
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
RATE, FPS = 48000, 60
DROP, BAR = 14.571, 60 / 140 * 4
LENGTH = DROP + 43 * BAR
MUSIC_DROP = 54.4   # where the bass arrives in "High Technologic Beat Explosion" by Loyalty Freak Music (CC0)


def bar(n):
    return DROP + n * BAR


# film time, take, from, to
CUTS = [(1.25, "32-report", 4.5, 11.0), (7.75, "32-report", 16.9, 22.7), (bar(3), "32-report", 36.8, 43.6), (bar(7), "28-talk", 15.0, 18.35),
        (bar(7) + 3.35, "28-talk", 19.7, 24.4), (bar(12), "35-anywhere", 6.0, 13.72), (bar(16.5), "34-next-day", 29.3, 31.7), (bar(16.5) + 2.4, "34-next-day", 33.1, 37.7)]
NARRATION = [("n-name", DROP + .8), ("n-a1", bar(26) + .3), ("n-a2", bar(26) + 2.4), ("n-a3", bar(26) + 5.0), ("n-a4", bar(26) + 7.45), ("n-a5", bar(26) + 10.1), ("n-end", bar(39) + .75)]
HITS = [DROP, *[bar(b) for b in (3, 7, 12, 16.5, 21, 23, 26, 34, 35, 36.4, 37.9, 39)]]
SWEEPS = [2.4, 9.8, *[bar(b) for b in (3, 7, 12, 16.5, 21, 23, 26, 39)]]


def decode(path, mono=True):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1" if mono else "2", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    data = np.frombuffer(raw, "float32")
    return data if mono else data.reshape(-1, 2)


def curve(x, gain=1.0):
    step = RATE // FPS
    n = len(x) // step
    return np.sqrt((x[:n * step].reshape(n, step) ** 2).mean(1)) * gain


def lay(track, clip, at):
    i = round(at * RATE)
    clip = clip[:len(track) - i]
    track[i:i + len(clip)] += clip


def sound(project, music):
    """Returns the finished mix and everything the picture follows."""
    sys.argv = ["prepare", str(project)]
    sys.path.insert(0, str(HERE))
    import prepare
    size = round(LENGTH * RATE)
    lanes, times, takes = {"you": np.zeros(size), "autos": np.zeros(size)}, {}, {}
    for at, name, a, b in CUTS:
        takes[name] = take = takes.get(name) or prepare.Take(name)
        times[name] = take.times
        for lane, whole in lanes.items():
            piece = take.lanes[lane][round(a * RATE):round(b * RATE)].astype("float64").copy()
            edge = round(.03 * RATE)
            piece[:edge] *= np.linspace(0, 1, edge)
            piece[-edge:] *= np.linspace(1, 0, edge)
            if at < DROP < at + b - a + 1.2:
                piece[-round(.7 * RATE):] *= np.linspace(1, 0, round(.7 * RATE))
            lay(whole, piece, at)
    for lane in lanes:
        lanes[lane] *= .16 / np.sqrt((lanes[lane][abs(lanes[lane]) > .02] ** 2).mean())
    narrator = np.zeros(size)
    for name, at in NARRATION:
        clip = decode(project / f"production/voice/{name}.wav")
        lay(narrator, clip * .21 / np.sqrt((clip[abs(clip) > .02] ** 2).mean()), at)
    voice = lanes["you"] + lanes["autos"] + narrator

    song = decode(music, False)[round((MUSIC_DROP - DROP) * RATE):][:size].astype("float64").copy()
    t = np.arange(size) / RATE
    song *= (.2 / np.sqrt((song[round(DROP * RATE):] ** 2).mean()))
    # The room is quiet until the drop: the music opens up under the sentence, then stops for a breath.
    shape = np.interp(t, [0, 1.2, 9.5, DROP - .38, DROP - .3, DROP - .02, DROP, bar(39), LENGTH - 2.4, LENGTH], [.0, .8, 1.5, 2.2, 0, 0, 1, 1, .8, 0])
    speaking = np.interp(t, np.arange(size // (RATE // FPS)) / FPS, curve(voice))
    hold = np.convolve((speaking[::800] > .012).astype(float), np.ones(24) / 24, "same")
    duck = 1 - .68 * np.interp(np.arange(size), np.arange(len(hold)) * 800, np.clip(hold * 1.6, 0, 1))
    mix = np.stack([voice, voice], 1) + song * (shape * duck)[:, None]

    rng = np.random.default_rng(7)
    noise = rng.standard_normal(size)
    for at in HITS:
        n = round(1.3 * RATE)
        s = np.arange(n) / RATE
        weight = .5 if at in (DROP, bar(39)) else .34
        boom = np.sin(2 * np.pi * (38 * s + 62 / 9 * (1 - np.exp(-9 * s)))) * np.exp(-3.6 * s) * weight + noise[:n] * np.exp(-48 * s) * .1
        lay(mix, np.stack([boom, boom], 1), at)
    for at in SWEEPS:
        n = round(.62 * RATE)
        s = np.linspace(0, 1, n)
        air = noise[5000:5000 + n]
        air = np.convolve(air, np.ones(9) / 9, "same") * np.sin(np.pi * s ** 2.2) * .13
        lay(mix, np.stack([air * (1 - s * .7), air * (.3 + s * .7)], 1), max(0, at - .34))
    n = round(3.2 * RATE)
    s = np.linspace(0, 1, n)
    rise = np.diff(noise[:n + 1]) * s ** 3 * .07 + np.sin(2 * np.pi * np.cumsum(120 + 760 * s ** 2) / RATE) * s ** 3 * .05
    lay(mix, np.stack([rise, rise], 1), DROP - .32 - 3.2)

    spectrum = song.mean(1)
    low = np.convolve(spectrum[::16], np.ones(24) / 24, "same")
    kick = np.abs(low)
    kick = np.maximum.reduceat(kick, np.arange(0, len(kick), RATE // 16 // FPS))[:round(LENGTH * FPS)]
    kick = np.clip((kick - np.percentile(kick, 55)) / (np.percentile(kick, 98) - np.percentile(kick, 55)), 0, 1)
    for i in range(1, len(kick)):
        kick[i] = max(kick[i], kick[i - 1] * .86)
    data = {"length": LENGTH, "times": times, "cuts": [{"at": at, "take": n, "a": a, "b": b} for at, n, a, b in CUTS], "kick": np.round(kick, 3).tolist(),
            **{k: np.round(np.clip(curve(v, 3.6), 0, 1), 3).tolist() for k, v in lanes.items()}}
    return mix, data


def shoot(job):
    data, lang, frames, target, still = job
    pipe = None if still else subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "15", "-threads", "2", "-pix_fmt", "yuv420p", str(target)], stdin=subprocess.PIPE)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--allow-file-access-from-files", "--force-color-profile=srgb"])
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        page.on("pageerror", lambda e: print("page:", e, flush=True))
        page.goto((HERE / "stage.html").as_uri() + f"?lang={lang}")
        page.evaluate("d => begin(d)", data)
        for t in frames:
            page.evaluate("t => draw(t)", t)
            shot = page.screenshot(type="jpeg", quality=96)
            if still:
                (Path(target) / f"{lang}-{t:06.2f}.jpg").write_bytes(shot)
            else:
                pipe.stdin.write(shot)
        browser.close()
    if pipe:
        pipe.stdin.close()
        assert pipe.wait() == 0
    return str(target)


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("--lang", default="zh")
    ask.add_argument("--at")
    ask.add_argument("--only", help="photograph these parts again and keep the rest")
    ask.add_argument("--out", type=Path, default=ROOT / "build/stage")
    ask.add_argument("--project", type=Path, default=ROOT.parent / "ultrademo/scaffold/projects/mindloom")
    ask.add_argument("--music", type=Path, default=ROOT.parent / "ultrademo/scaffold/music/loyalty-freak-music-high-technologic-beat-explosion.mp3")
    ask.add_argument("--workers", type=int, default=5)
    a = ask.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    mix, data = sound(a.project, a.music)
    if a.at:
        shoot((data, a.lang, [float(x) for x in a.at.split(",")], a.out, True))
        return
    raw = a.out / "mix.f32"
    mix.astype("float32").tofile(raw)
    total = round(LENGTH * FPS)
    edges = np.linspace(0, total, 19).round().astype(int)
    jobs = [(data, a.lang, [(i + .5) / FPS for i in range(lo, hi)], a.out / f"{a.lang}-{k:02d}.mp4", False) for k, (lo, hi) in enumerate(zip(edges, edges[1:]))]
    again = [jobs[int(k)] for k in a.only.split(",")] if a.only else jobs
    with ProcessPoolExecutor(a.workers) as pool:
        list(pool.map(shoot, again))
    parts = [job[3] for job in jobs]
    listing = a.out / f"{a.lang}.txt"
    listing.write_text("".join(f"file '{Path(p).name}'\n" for p in parts), encoding="utf8")
    film = a.out / f"keynote-{a.lang}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listing, "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", raw, "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-pix_fmt", "yuv420p",
                    "-af", "loudnorm=I=-14:TP=-2:LRA=11,aresample=192000,alimiter=limit=0.78:attack=1:release=60:level=false,aresample=48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", film], check=True)
    print(film, f"{LENGTH:.1f}s", f"{film.stat().st_size / 1e6:.1f}MB")


if __name__ == "__main__":
    main()
