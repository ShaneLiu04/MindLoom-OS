"""The launch film, 1920x1080: python scripts/demos/keynote.py [--preview]

Footage is the product running, taken with `--take` (32-report, 28-talk, 34-next-day, 35-anywhere). Speech in it is what the system heard and said. Pauses are cut; nothing is sped up.
The narrator is synthetic too. Figures on screen come from the takes, the roadmap and eval/intent.mjs.
"""
import bisect
import io
import json
import math
import sys
import wave
from fractions import Fraction
from functools import lru_cache
from pathlib import Path

import av
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFont

from voice import in_step, lane as on_clock

ROOT = Path(__file__).resolve().parents[2]
PREVIEW = "--preview" in sys.argv
TAKES = ROOT / "build/takes"
OUT = ROOT / "docs/promotion/xiaohongshu-mindloom/视频"
W, H, FPS, RATE = 1920, 1080, 30, 48000
BLACK, WHITE, GREY, FAINT, BLUE, LINE = "#08090b", "#f5f5f7", "#8e8e93", "#5a5a60", "#4c97ff", "#2b2c31"


# ---- type
@lru_cache(None)
def font(size, style="b"):
    return ImageFont.truetype({"b": "msyhbd.ttc", "r": "msyh.ttc", "l": "msyhl.ttc", "m": "consola.ttf"}[style], size)


def ease(x):
    x = min(1, max(0, x))
    return 1 - (1 - x) ** 3


def swing(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


@lru_cache(140)
def glyphs(text, size, style, color):
    box = font(size, style).getbbox(text)
    layer = Image.new("RGBA", (box[2] + 8, box[3] + 12), (0, 0, 0, 0))
    ImageDraw.Draw(layer).text((2, 2), text, font=font(size, style), fill=color)
    return layer


def put(page, layer, x, y, alpha=1.0):
    if alpha <= 0:
        return
    if alpha < 1:
        layer = layer.copy()
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    page.paste(layer, (round(x), round(y)), layer)


def write(page, text, x, y, size=60, style="b", color=WHITE, at=0.0, now=99.0, out=None, anchor="l", rise=26):
    """Text that arrives: a short fade and a small rise, then it stays."""
    k = ease((now - at) / .55)
    if out is not None:
        k *= 1 - swing((now - out) / .35)
    layer = glyphs(text, size, style, color)
    x -= {"l": 0, "m": layer.width / 2, "r": layer.width}[anchor]
    put(page, layer, x, y + (1 - ease((now - at) / .7)) * rise, k)


def plate(draw, box, fill, radius=22, outline=None, width=2):
    draw.rounded_rectangle(box, radius, fill=fill, outline=outline, width=width)


@lru_cache(None)
def logo(size):
    k, s = 6, size * 6 / 100
    pic = Image.new("RGBA", (size * k, size * k))
    a, b = Image.new("L", pic.size), Image.new("L", pic.size)
    ImageDraw.Draw(a).rounded_rectangle((4 * s, 34 * s, 64 * s, 94 * s), 19 * s, fill=255)
    ImageDraw.Draw(b).ellipse((32 * s, 4 * s, 96 * s, 68 * s), fill=255)
    pic.paste(WHITE, (0, 0), a)
    pic.paste("#0a78ff", (0, 0), b)
    pic.paste(BLACK, (0, 0), ImageChops.multiply(a, b))
    return pic.resize((size, size), Image.Resampling.LANCZOS)


# ---- sound
def tone(path):
    with wave.open(str(path)) as f:
        data, rate = np.frombuffer(f.readframes(-1), "int16").astype("float32") / 32768, f.getframerate()
    n = round(len(data) / rate * RATE)
    return np.interp(np.arange(n) / RATE, np.arange(len(data)) / rate, data).astype("float32")


def speech(name):
    data = tone(TAKES / "narration" / f"{name}.wav")
    loud = np.where(abs(data) > .02)[0]
    return data[max(0, loud[0] - 2400):loud[-1] + 4800] * .78


def decode(path):
    parts = []
    with av.open(str(path)) as box:
        turn = av.AudioResampler("fltp", "mono", RATE)
        for piece in box.decode(audio=0):
            parts += [p.to_ndarray()[0] for p in turn.resample(piece)]
    return np.concatenate(parts)


class Take:
    def __init__(self, name):
        self.path, data = TAKES / name, json.loads((TAKES / name / "take.json").read_text(encoding="utf8"))
        self.zero = data["captions"][0][0]
        self.times = [t - self.zero for t in data["frames"]]
        size = round((self.times[-1] + 2) * RATE)
        self.lanes = {}
        for lane, start in data["audio"].items():
            sound = on_clock(str(self.path / f"{lane}.webm"), RATE)
            lead = round((start - self.zero) * RATE)
            whole = np.zeros(size, "float32")
            sound = sound[:size - lead]
            whole[lead:lead + len(sound)] = sound
            self.lanes[lane] = whole
        in_step(data["captions"], self.zero, self.lanes["you"], RATE)

    @lru_cache(3)
    def still(self, n):
        return Image.open(self.path / f"{n:05d}.jpg").convert("RGB")

    def picture(self, t):
        return self.still(max(0, bisect.bisect_right(self.times, t) - 1))

    def sound(self, a, b):
        cut = slice(round(a * RATE), round(b * RATE))
        return self.lanes["you"][cut] * 1.0 + self.lanes["autos"][cut] * .8


# ---- the film is a list of shots: how long, what it draws, what it sounds like
class Shot:
    def __init__(self, seconds, draw, sound=(), fade=.35):
        self.seconds, self.draw, self.sound, self.fade = seconds, draw, sound, fade


def blank():
    return Image.new("RGB", (W, H), BLACK)


def footage(take, cuts, camera, said=(), notes=(), over=()):
    """Full-screen product. `camera` is [(seconds, (x, y, width))] in the page's own 1280x720 coordinates."""
    lengths = [b - a for a, b in cuts]
    total = sum(lengths)

    def source(t):
        for (a, b), long in zip(cuts, lengths):
            if t < long:
                return a + t
            t -= long
        return cuts[-1][1] - .02

    def view(t):
        before = camera[0]
        for key in camera[1:]:
            if t < key[0]:
                break
            before = key
        i = camera.index(before)
        if i == 0:
            return before[1]
        k = swing((t - before[0]) / 1.1)
        return tuple(p + (q - p) * k for p, q in zip(camera[i - 1][1], before[1]))

    def draw(t):
        x, y, wide = view(t)
        x, y = min(max(0, x), 1280 - wide), min(max(0, y), 720 - wide * 9 / 16)
        still = take.picture(source(t))
        k = still.width / 1280
        page = still.resize((W, H), Image.Resampling.BICUBIC, box=(x * k, y * k, (x + wide) * k, (y + wide * 9 / 16) * k))
        lines = [(a, b, text) for a, b, text in said if a - .1 <= t <= b + .3]
        shown = [(a, b, value, text) for a, b, value, text in notes if a <= t <= b + .3]
        if lines or shown:
            put(page, shade(), 0, 0, min(1, max([ease((t - a) / .4) * (1 - swing((t - b) / .3)) for a, b, *_ in lines + shown])))
        for a, b, text in lines:
            write(page, f"「{text}」", W / 2, 930, 54, color=WHITE, at=a, now=t, out=b, anchor="m", rise=14)
        for a, b, value, text in shown:
            left = glyphs(value, 76, "b", BLUE).width
            write(page, value, 96, 906, 76, color=BLUE, at=a, now=t, out=b, rise=14)
            write(page, text, 96 + left + 26, 936, 40, "r", at=a + .1, now=t, out=b, rise=14)
        for extra in over:
            extra(page, t)
        return page
    sound, at = [], 0
    for (a, b), long in zip(cuts, lengths):
        piece = take.sound(a, b).copy()
        edge = min(1200, len(piece) // 2)
        piece[:edge] *= np.linspace(0, 1, edge)
        piece[-edge:] *= np.linspace(1, 0, edge)
        sound.append((at, piece))
        at += long
    return Shot(total, draw, sound)


@lru_cache(None)
def shade():
    ramp = np.zeros((H, W, 4), "uint8")
    ramp[..., 3] = (np.clip((np.arange(H) - 700) / 260, 0, 1) ** .8 * 235)[:, None]
    ramp[..., :3] = (8, 9, 11)
    return Image.fromarray(ramp, "RGBA")


def spoken(*lines, lead=.3, gap=.35, tail=.5):
    """Lay narration end to end; returns when each line starts, the sound and the length."""
    at, starts, sound = lead, [], []
    for name in lines:
        clip = speech(name)
        starts.append(at)
        sound.append((at, clip))
        at += len(clip) / RATE + gap
    return starts, sound, at - gap + tail


def hook():
    (a, b), sound, long = spoken("hook1", "hook2", gap=1.5, tail=.9)
    tools = ["文件夹", "表格", "会议纪要", "播放器", "演示文稿"]

    def draw(t):
        page = blank()
        write(page, "做一次项目汇报，", W / 2, 250, 92, at=a - .1, now=t, out=b - .4, anchor="m")
        write(page, "你要打开几个软件？", W / 2, 376, 92, at=a + .9, now=t, out=b - .4, anchor="m")
        for i, name in enumerate(tools):
            write(page, name, 330 + i * 315, 640, 50, "r", GREY, at=a + 2.1 + i * .34, now=t, out=b - .4, anchor="m")
        write(page, "如果只用说的呢？", W / 2, 452, 116, at=b - .05, now=t, anchor="m")
        return page
    return Shot(long, draw, sound)


def reveal():
    (a,), sound, long = spoken("name", lead=.7, tail=.9)

    def draw(t):
        page = blank()
        size = 210
        k = ease(t / .9)
        put(page, logo(size), W / 2 - size / 2, 250 + (1 - k) * 30, k)
        write(page, "灵犀 OS", W / 2, 500, 128, at=.45, now=t, anchor="m")
        write(page, "AI 原生智能体操作系统", W / 2, 690, 58, "r", BLUE, at=a + 1.7, now=t, anchor="m")
        return page
    return Shot(long, draw, sound)


def path():
    (a, b, c), sound, long = spoken("path1", "path2", "path3", gap=.7, tail=1.5)
    steps = [("听", "边说边读", "语音识别把已听到的部分，随时交给模型"), ("懂", "report 星舟 3 trend,timeline,media 树林", "模型写出的全部内容，只有这一行"),
             ("查", "操作存在，参数合法", "不合规就不执行；写入还要再等你确认"), ("做", "回归测试.csv : 8  →  86.4%", "系统从你的文件取数，再装配成页面")]
    when = [a + .4, b, b + 2.6, c + .3]

    def draw(t):
        page = blank()
        pen = ImageDraw.Draw(page)
        write(page, "「把星舟半年进展做成三页汇报，加上树林那段视频」", 150, 110, 50, color=GREY, at=.1, now=t)
        for i, (word, main, note) in enumerate(steps):
            y, k = 244 + i * 188, ease((t - when[i]) / .5)
            if k <= 0:
                continue
            hot = i == 1 and b <= t < c - .2
            if i:
                pen.line((190, y - 62, 190, y - 62 + 40 * k), fill=FAINT, width=3)
            write(page, word, 190, y - 4, 76, color=BLUE if hot else WHITE, at=when[i], now=t, anchor="m")
            write(page, main, 300, y, 48, "m" if main.isascii() else "b", BLUE if hot else WHITE, at=when[i] + .08, now=t)
            write(page, note, 300, y + 70, 34, "r", GREY, at=when[i] + .2, now=t)
        return page
    return Shot(long, draw, sound)


def title(line, big, small):
    (a,), sound, long = spoken(line, tail=.45)

    def draw(t):
        page = blank()
        write(page, big, W / 2, 400, 124, at=a - .15, now=t, anchor="m")
        write(page, small, W / 2, 596, 46, "r", GREY, at=a + .5, now=t, anchor="m")
        return page
    return Shot(long, draw, sound)


def architecture():
    names = ["arch0", "arch1", "arch2", "arch3", "arch4", "arch5", "arch6"]
    at, sound, long = spoken(*names, gap=.45, tail=2.2)
    cells = [("意图", "Intent", ["模型理解，系统检查", "有歧义就反问", "新要求取代旧要求"]), ("内容", "Content", ["空闲时建索引", "事实带文件和行号", "变化只重算一份"]),
             ("智能体", "Agent", ["选择能力并执行", "写入前完整念出", "旧结果不能覆盖新要求"]), ("界面", "Surface", ["描述与组件分开", "改一处，其余不动", "可导出为原生 PPT"])]

    def draw(t):
        page = blank()
        pen = ImageDraw.Draw(page)
        write(page, "四个运行时", 140, 92, 82, at=at[0], now=t)
        write(page, "说话 · 打字 · 选中文字", 1780, 128, 36, "r", GREY, at=at[0] + .5, now=t, anchor="r")
        for i, (name, code, lines) in enumerate(cells):
            begin, x = at[i + 1], 140 + i * 418
            k = ease((t - begin) / .55)
            if k <= 0:
                continue
            hot = begin <= t < at[i + 2] - .1
            y = 262 + (1 - k) * 26
            plate(pen, (x, y, x + 386, y + 420), "#121317" if not hot else "#10213c", outline=BLUE if hot else LINE, width=3 if hot else 2)
            write(page, name, x + 32, y + 30, 58, at=begin, now=t, rise=0)
            write(page, code, x + 34, y + 112, 32, "m", BLUE if hot else GREY, at=begin, now=t, rise=0)
            for j, line in enumerate(lines):
                write(page, line, x + 34, y + 202 + j * 62, 33, "r", WHITE if hot else "#c4c4c9", at=begin + .15 + j * .1, now=t, rise=0)
        k = ease((t - at[5]) / .6)
        if k > 0:
            hot = t >= at[5]
            plate(pen, (140, 724, 140 + 1640 * k, 868), BLUE if hot else "#121317")
            for i, word in enumerate(("授权", "出处", "确认", "撤销")):
                write(page, word, 345 + i * 410, 762, 52, color="#04122a", at=at[5] + .3 + i * .16, now=t, anchor="m", rise=0)
        write(page, "模型可以更换，这一层不变", W / 2, 930, 44, "r", GREY, at=at[6], now=t, anchor="m")
        return page
    return Shot(long, draw, sound)


def engineering():
    at, sound, long = spoken("eng0", "eng1", "eng2", "eng3", gap=.6, tail=1.8)
    facts = [("2.3 GB", "0.6 GB", "模型私有内存", "换一种量化格式，免去推理库复制权重"), ("18 秒", "1.8 秒", "开口后的第一次等待，最慢时", "预热时先跑一步，把权重真正读进内存"),
             ("", "28 / 30", "没见过的说法，选对操作", "Qwen3 4B，中文小规模测试")]

    def draw(t):
        page = blank()
        pen = ImageDraw.Draw(page)
        write(page, "只用一台普通电脑的 CPU", 140, 100, 78, at=at[0], now=t)
        for i, (old, new, name, how) in enumerate(facts):
            y, begin = 292 + i * 226, at[i + 1]
            if t < begin:
                continue
            pen.line((140, y - 28, 140 + 1640 * ease((t - begin) / .7), y - 28), fill=LINE, width=2)
            write(page, name, 140, y + 14, 46, at=begin, now=t)
            write(page, how, 140, y + 86, 34, "r", GREY, at=begin + .2, now=t)
            write(page, new, 1780, y - 6, 124, color=BLUE, at=begin + (1.5 if old else .2), now=t, anchor="r")
            if old:
                left = 1780 - glyphs(new, 124, "b", BLUE).width - 60
                write(page, old, left, y + 42, 62, "r", FAINT, at=begin + .3, now=t, anchor="r")
                gone = ease((t - begin - 1.5) / .4)
                if gone > 0:
                    wide = glyphs(old, 62, "r", FAINT).width
                    pen.line((left - wide, y + 86, left - wide + wide * gone, y + 86), fill=FAINT, width=4)
        return page
    return Shot(long, draw, sound)


def ending():
    (a,), sound, long = spoken("end", lead=.6, tail=3.2)

    def draw(t):
        page = blank()
        k = ease(t / .8)
        put(page, logo(170), W / 2 - 85, 236 + (1 - k) * 24, k)
        write(page, "灵犀 OS", W / 2, 438, 112, at=.4, now=t, anchor="m")
        write(page, "AI 原生智能体操作系统", W / 2, 606, 52, "r", BLUE, at=.8, now=t, anchor="m")
        write(page, "跟电脑，说事情就好", W / 2, 744, 50, at=a + 1.9, now=t, anchor="m")
        write(page, "画面为真实运行录制，等待有剪辑，未加速。示例数据，语音均为合成。单台 Windows 电脑，仅用 CPU。", W / 2, 968, 27, "r", FAINT, at=a + 2.4, now=t, anchor="m")
        return page
    return Shot(long, draw, sound, fade=.6)


def slides():
    """The exported file as PowerPoint draws it."""
    with av.open(str(ROOT / "docs/demos/32-report.zh-CN.mp4")) as box:
        for frame in box.decode(video=0):
            last = frame
    sheet = last.to_image().crop((0, 0, 1280, 666)).resize((1500, 780), Image.Resampling.LANCZOS)

    def draw(t):
        page = blank()
        k = ease(t / .6)
        big = sheet.crop((60, 0, 1440, 780))
        put(page, big.convert("RGBA"), 270, 60 + (1 - k) * 30, k)
        write(page, "导出后，在 PowerPoint 里接着改", W / 2, 898, 56, at=.3, now=t, anchor="m")
        return page
    return Shot(3.4, draw)


def bed(length, voice):
    """A quiet chord under everything, lower again whenever someone speaks."""
    t = np.arange(length) / RATE
    out = np.zeros(length)
    chords = [(110, 164.8, 220, 261.6, 329.6), (87.3, 174.6, 220, 261.6, 349.2), (130.8, 196, 261.6, 329.6, 392), (98, 146.8, 246.9, 293.7, 392)]
    span = 8.0
    for i in range(math.ceil(length / RATE / span) + 1):
        a, b = round((i * span - 1.6) * RATE), round(((i + 1) * span + 1.6) * RATE)
        lo, hi = max(0, a), min(length, b)
        if lo >= hi:
            continue
        x = (np.arange(lo, hi) - a) / (b - a)
        swell = np.sin(np.pi * np.clip(x, 0, 1)) ** .6
        for j, f in enumerate(chords[i % 4]):
            for detune in (-.35, .4):
                out[lo:hi] += np.sin(2 * np.pi * (f + detune) * t[lo:hi] + j) * swell * (.5 if j else .9) / (1 + j * .35)
    out *= .03 * np.clip(t / 2, 0, 1) * np.clip((length / RATE - t) / 3, 0, 1)
    block = RATE // 20
    level = np.sqrt(np.add.reduceat(voice ** 2, np.arange(0, length, block)) / block)
    held = np.array([level[max(0, i - 2):i + 12].max() for i in range(len(level))])
    duck = np.interp(np.arange(length), np.arange(len(held)) * block, np.where(held > .01, .38, 1.0))
    smooth = np.convolve(duck[::480], np.ones(40) / 40, "same")
    return (out * np.interp(np.arange(length), np.arange(len(smooth)) * 480, smooth)).astype("float32")


def film():
    report, talk, day, anywhere = Take("32-report"), Take("28-talk"), Take("34-next-day"), Take("35-anywhere")
    full = (0, 0, 1280)
    return [
        hook(),
        footage(report, [(4.4, 12.0), (15.0, 18.6), (33.0, 35.6)], [(0, full), (2.2, (212, 0, 1068)), (7.6, (236, 0, 900))],
                said=[(.2, 6.3, "把星舟半年进展做成三页汇报，加上树林那段视频")], notes=[(7.8, 10.9, "0.9 秒", "从开口，到草稿出现在屏幕上")]),
        reveal(),
        footage(report, [(36.6, 42.6)], [(0, (212, 0, 1068)), (3.0, (236, 0, 820))], said=[(.2, 1.9, "第二页换成表格")], notes=[(3.6, 5.6, "只改第二页", "另外两页没有动")]),
        footage(report, [(69.4, 75.4)], [(0, (212, 0, 1068))], said=[(.2, 2.2, "可以了，导出来吧")]),
        slides(),
        path(),
        title("talk", "随时打断", "声音先压低，听懂了再停"),
        footage(talk, [(9.0, 11.4), (15.0, 23.4)], [(0, (212, 0, 1068)), (4.6, (420, 0, 860))], said=[(3.2, 5.4, "等等，九月为什么降了")], notes=[(6.0, 10.8, "0.2 秒", "声音压低，约 0.5 秒停下")]),
        footage(talk, [(35.7, 40.6)], [(0, (420, 0, 860))], said=[(.2, 1.1, "继续")], notes=[(1.9, 4.5, "回到原处", "接着讲刚才没讲完的那一句")]),
        title("day", "第二天，接着做", "页面、草稿和没确认的笔记，都还在"),
        footage(day, [(4.4, 13.4)], [(0, full), (3.4, (212, 0, 1068))], said=[(.2, 2.7, "昨天做到一半的那个接着弄")]),
        footage(day, [(29.2, 41.0)], [(0, (212, 0, 1068)), (4.4, (212, 60, 1000))], said=[(.2, 2.2, "和昨天那版比一下")], notes=[(5.0, 11.8, "两处更正", "新旧数字并排，标出来给你")]),
        title("any", "在任何软件里", "一个快捷键，原来的窗口仍在最前"),
        footage(anywhere, [(4.2, 8.9), (10.6, 17.4)], [(0, (0, 0, 1280)), (6.2, (560, 150, 720))], said=[(1.9, 4.3, "帮我核对一下选中的这句")], notes=[(7.0, 11.0, "92% → 86.4%", "对不上，出处在第 8 行")]),
        architecture(),
        engineering(),
        ending(),
    ]


def render(shots, preview):
    OUT.mkdir(exist_ok=True)
    starts, at = [], 0.0
    for shot in shots:
        starts.append(at)
        at += shot.seconds - shot.fade
    total = at + shots[-1].fade
    size = round(total * RATE) + RATE
    voice = np.zeros(size, "float32")
    for shot, start in zip(shots, starts):
        for when, clip in shot.sound:
            lo = round((start + when) * RATE)
            voice[lo:lo + len(clip)] += clip[:size - lo]
    voice = voice[:round(total * RATE)]
    mix = voice + bed(len(voice), voice)
    # Both may speak at once. Bend the peaks instead of cutting them off.
    mix = np.where(abs(mix) > .7, np.sign(mix) * (.7 + .25 * np.tanh((abs(mix) - .7) / .25)), mix) * .97
    frames = round(total * FPS)
    print(f"{total:.1f}s, {frames} frames", [f"{s:.1f}" for s in starts], flush=True)
    if preview:
        marks = [min(total - .1, s + shot.seconds * k) for s, shot in zip(starts, shots) for k in ((.35, .8) if shot.seconds > 5 else (.6,))]
        sheet = Image.new("RGB", (4 * 484, -(-len(marks) // 4) * 276), "#444")
        for i, t in enumerate(marks):
            n = max(j for j, s in enumerate(starts) if s <= t)
            sheet.paste(shots[n].draw(t - starts[n]).resize((480, 270), Image.Resampling.LANCZOS), (i % 4 * 484, i // 4 * 276))
        sheet.save(ROOT / "build/keynote.png")
        return
    movie = av.open(str(OUT / "灵犀OS-发布视频.mp4"), "w", options={"movflags": "+faststart"})
    video = movie.add_stream("libx264", rate=FPS, options={"crf": "19", "preset": "medium", "threads": "3", "x264-params": "rc-lookahead=12:ref=2"})
    video.width, video.height, video.pix_fmt = W, H, "yuv420p"
    sound = movie.add_stream("aac", rate=RATE)
    sound.layout = "stereo"
    for f in range(frames):
        t = f / FPS
        n = max(j for j, s in enumerate(starts) if s <= t)
        page = shots[n].draw(t - starts[n])
        if n and t - starts[n] < shots[n - 1].fade:
            page = Image.blend(shots[n - 1].draw(t - starts[n - 1]), page, swing((t - starts[n]) / shots[n - 1].fade))
        if total - t < .8:
            page = Image.blend(blank(), page, max(0, (total - t) / .8))
        for packet in video.encode(av.VideoFrame.from_image(page)):
            movie.mux(packet)
        del page
        if f % 600 == 0:
            print(f, flush=True)
    both = np.stack([mix, mix]).astype("float32")
    for k in range(0, both.shape[1], 1024):
        block = av.AudioFrame.from_ndarray(np.ascontiguousarray(both[:, k:k + 1024]), "fltp", "stereo")
        block.sample_rate, block.pts, block.time_base = RATE, k, Fraction(1, RATE)
        for packet in sound.encode(block):
            movie.mux(packet)
    for stream in (video, sound):
        for packet in stream.encode():
            movie.mux(packet)
    movie.close()
    shots[2].draw(5).save(OUT / "视频封面.png")


if __name__ == "__main__":
    render(film(), PREVIEW)
