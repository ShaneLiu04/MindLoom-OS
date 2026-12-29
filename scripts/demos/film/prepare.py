"""Voices, fonts and the still for the launch film: python scripts/demos/film/prepare.py <project>

The narrator is Kokoro (build/kokoro), checked line by line with the recogniser. The conversation in shot 6 is the
product's own recording, taken with `28-talk.py --take`. Needs fonttools, brotli, ffmpeg, and the fonts in build/fonts.
"""
import difflib
import json
import re
import subprocess
import sys
import wave
from pathlib import Path

import av
import numpy as np
import sherpa_onnx as so

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts/demos"))
from voice import in_step, lane as on_clock  # noqa: E402

TAKES, RATE = ROOT / "build/takes", 48000
OUT = Path(sys.argv[1]).resolve()
VOICE = OUT / "production/voice"
# What is shown, and how it is written for the voice to read well.
LINES = {
    "hook": ("每做一次汇报，你都在几个软件之间来回搬运。", "每做一次汇报，你都在几个软件之间，来回搬运。"),
    "draft": ("话还没说完，草稿已经出现在屏幕上。", "话还没说完，草稿已经出现在屏幕上。"),
    "draft2": ("曲线、节点、影片，都取自你自己的文件。", "曲线、节点、影片，都取自你自己的文件。"),
    "name": ("这就是灵犀 OS，AI 原生的智能体操作系统。", "这就是灵犀 O S。A I 原生的智能体操作系统。"),
    "edit": ("说改哪一页，就只动哪一页。", "说改哪一页，就只动哪一页。"),
    "edit2": ("满意了，导出成还能继续编辑的 PPT。", "满意了，导出成还能继续编辑的 P P T。"),
    "check": ("在任何软件里选中一句话，它会翻到原文件的那一行，指出哪里不一致。", "在任何软件里选中一句话，它会翻到原文件的那一行，指出哪里不一致。"),
    "day": ("隔了一夜，资料有更新。它记得昨天那一版，也指得出哪两处变了。", "隔了一夜，资料有更新。它记得昨天那一版，也指得出哪两处变了。"),
    "a0": ("一句话的背后，是四个运行时。", "一句话的背后，是四个运行时。"),
    "a1": ("意图，听懂你要什么。", "意图，听懂你要什么。"),
    "a2": ("内容，提前读透你的资料。", "内容，提前读透你的资料。"),
    "a3": ("执行，等你点头才动手。", "执行，等你点头才动手。"),
    "a4": ("界面，按照任务现场组装。", "界面，按照任务现场组装。"),
    "a5": ("授权、来源和撤销，一直由系统来管。", "授权、来源和撤销，一直由系统来管。"),
    "l0": ("整套系统，只用一台普通电脑的处理器。", "整套系统，只用一台普通电脑的处理器。"),
    "l1": ("模型内存，压到0.6GB。", "模型内存，压到零点六 G B。"),
    "l2": ("第一句话的等待，从18秒降到1.8秒。", "第一句话的等待，从十八秒，降到一点八秒。"),
    "v1": ("用户，把时间留给判断。", "用户，把时间留给判断。"),
    "v2": ("开发者写一次能力，到处可用。", "开发者写一次能力，到处可用。"),
    "v3": ("设备厂商，把入口和数据留在自己的终端上。", "设备厂商，把入口和数据留在自己的终端上。"),
    "end": ("灵犀 OS。跟电脑，说事情就好。", "灵犀 O S。跟电脑，说事情就好。"),
}
USER = {"make": "把星舟半年进展做成三页汇报，加上树林那段视频", "table": "第二页换成表格", "verify": "帮我核对一下选中的这句", "compare": "和昨天那版比一下"}


def tone(path):
    with wave.open(str(path)) as f:
        data, rate = np.frombuffer(f.readframes(-1), "int16").astype("float32") / 32768, f.getframerate()
    n = round(len(data) / rate * RATE)
    return np.interp(np.arange(n) / RATE, np.arange(len(data)) / rate, data).astype("float32")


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


def save(name, data, rate=RATE):
    with wave.open(str(VOICE / f"{name}.wav"), "wb") as f:
        f.setnchannels(1), f.setsampwidth(2), f.setframerate(rate)
        f.writeframes((np.clip(data, -1, 1) * 32767).astype("int16").tobytes())


def loudness(data, step=1600):
    return [round(float(np.sqrt((data[i:i + step] ** 2).mean())) * 4, 3) for i in range(0, len(data) - step, step)]


def narrate():
    d, media = str(ROOT / "build/kokoro"), ROOT / "agentic-os/build/media/sensevoice"
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(
        model=d + "/model.onnx", voices=d + "/voices.bin", tokens=d + "/tokens.txt", data_dir=d + "/espeak-ng-data", dict_dir=d + "/dict", lexicon=f"{d}/lexicon-us-en.txt,{d}/lexicon-zh.txt"), num_threads=4)))
    ears = so.OfflineRecognizer.from_sense_voice(model=str(next(media.rglob("*.onnx"))), tokens=str(next(media.rglob("*tokens*"))), num_threads=4, use_itn=True, language="zh")
    bare = lambda t: re.sub(r"[\W_]", "", t).replace("灵溪", "灵犀").lower()
    for name, (shown, spoken) in LINES.items():
        best = None
        for speed in (1.28, 1.24, 1.32, 1.2, 1.16, 1.1):
            clip = tts.generate(spoken, sid=33, speed=speed)
            data = np.array(clip.samples, dtype="float32")
            heard = ears.create_stream()
            heard.accept_waveform(clip.sample_rate, data)
            ears.decode_stream(heard)
            score = difflib.SequenceMatcher(None, bare(shown), bare(heard.result.text)).ratio()
            if best is None or score > best[0] + .02:
                best = (score, data, heard.result.text)
            if score > .97:
                break
        score, data, text = best
        loud = np.where(abs(data) > .015)[0]
        data = data[max(0, loud[0] - 600):loud[-1] + 1800]
        save(f"n-{name}", data / abs(data).max() * .8, clip.sample_rate)
        print(f"{name} {score:.2f} {text}")


def converse():
    """Shot 6: the system is cut off, then answers. The wait between is shortened."""
    take, curves = Take("28-talk"), {}
    for lane, name in (("you", "u"), ("autos", "s")):
        x = take.lanes[lane]
        y = np.concatenate([x[round(a * RATE):round(b * RATE)] for a, b in ((12.45, 18.35), (19.7, 23.75))])
        if name == "u":
            y[:round(3.2 * RATE)] = 0
        y /= max(.01, abs(y).max()) / .8
        save(f"talk-{name}", y)
        curves[name] = loudness(y)
    for name, said in USER.items():
        x = tone(TAKES / f"voices/{said}.wav")
        loud = np.where(abs(x) > .015)[0]
        x = x[max(0, loud[0] - 1200):loud[-1] + 3600]
        save(f"u-{name}", x)
        curves[name] = loudness(x)
    (OUT / "talk-env.json").write_text(json.dumps(curves))


def level():
    for path in VOICE.glob("*.wav"):
        if path.name.endswith(".n.wav"):
            continue
        told = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True, encoding="utf8", errors="ignore").stderr
        gain = -16 - float(re.findall(r"I:\s*(-?[\d.]+) LUFS", told)[-1])
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-af", f"volume={gain:.2f}dB,alimiter=limit=0.84:level=false", "-ar", str(RATE), path.with_suffix(".n.wav")], check=True)


def dress():
    from fontTools import subset
    text = "".join(p.read_text(encoding="utf8") for p in Path(__file__).parent.glob("*.mjs")) + "".join(map(chr, range(32, 127)))
    for source, name in (("NotoSansSC.ttf", "noto-sans-sc"), ("JBMono.ttf", "jetbrains-mono")):
        how = subset.Options(flavor="woff2", layout_features=["*"])
        font = subset.load_font(str(ROOT / "build/fonts" / source), how)
        cut = subset.Subsetter(how)
        cut.populate(text=text)
        cut.subset(font)
        subset.save_font(font, str(OUT / f"assets/fonts/{name}.woff2"), how)
    with av.open(str(ROOT / "agentic-os/media-examples/C001.mp4")) as box:
        next(f for f in box.decode(video=0) if f.time >= 7).to_image().save(OUT / "assets/forest.jpg", quality=92)


if __name__ == "__main__":
    VOICE.mkdir(parents=True, exist_ok=True)
    (OUT / "assets/fonts").mkdir(parents=True, exist_ok=True)
    narrate(), converse(), level(), dress()
