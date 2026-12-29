"""Ten-second loops for the architecture section, cut from the voice recordings at their original speed."""
import io
from pathlib import Path

import av
from PIL import Image

DEMOS = Path(__file__).resolve().parents[2] / "docs/demos"
CUTS = {"intent": ("33-own-words", 35, 48), "content": ("29-media", 4.6, 17), "agent": ("31-return", 17, 30), "surface": ("32-report", 40.6, 50)}
for name, (demo, start, end) in CUTS.items():
    for language in ("", ".zh-CN"):
        stills, step = [], 0
        with av.open(str(DEMOS / f"{demo}{language}.mp4")) as box:
            for frame in box.decode(video=0):
                if frame.time >= end:
                    break
                if frame.time >= start and (step := step + 1) % 5 == 1:
                    still = io.BytesIO()
                    frame.to_image().resize((960, 540), Image.Resampling.LANCZOS).save(still, "PNG", compress_level=1)
                    stills.append(still)
        sample = Image.new("RGB", (240, 135 * len(stills[::5])))
        for i, still in enumerate(stills[::5]):
            sample.paste(Image.open(still).resize((240, 135)), (0, 135 * i))
        palette = sample.quantize(220)
        frames = (Image.open(s).quantize(palette=palette, dither=Image.Dither.NONE) for s in stills)
        path = DEMOS / f"runtime-{name}{language}.gif"
        next(frames).save(path, save_all=True, append_images=frames, duration=208, loop=0, optimize=True)
        print(path.name, len(stills), path.stat().st_size // 1024, "KB")
