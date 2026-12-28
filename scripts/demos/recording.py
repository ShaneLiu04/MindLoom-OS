"""Record only the browser viewport. Add captions and pointer ink offline."""
import io
import os
from pathlib import Path
import shutil
import tempfile

from PIL import Image, ImageDraw, ImageFont

POINTER = [(0, 0), (1, 23), (7, 17), (12, 27), (17, 24), (12, 15), (21, 15)]


def draw_pointer(draw, x, y, pressed=False):
    if pressed:
        draw.ellipse((x-19, y-19, x+19, y+19), outline="#0a84ff", width=4)
    draw.polygon([(x+dx, y+dy) for dx, dy in POINTER],
                 fill="white", outline="#1d1d1f", width=2)


class Recording:
    def __init__(self, root, episode):
        self.root = root
        self.episode = episode
        fonts = Path(os.environ["WINDIR"]) / "Fonts"
        self.label = ImageFont.truetype(str(fonts / "segoeuib.ttf"), 18)
        self.font = ImageFont.truetype(str(fonts / "seguisb.ttf"), 23)
        self.frames = []
        self.times = []
        self.caption = ""

    def _footer(self, draw, caption):
        draw.text((28, 692), f"MindLoom OS   /   {self.episode}", anchor="lm",
                  font=self.label, fill="#62b0ff")
        draw.line((236, 681, 236, 705), fill="#48484c", width=2)
        assert draw.textlength(caption, font=self.font) < 1000
        draw.text((258, 692), caption, anchor="lm", font=self.font, fill="white")

    def add_frame(self, image, caption, ms, box=None, background="#1d1d1f"):
        shot = image if image.mode == "RGB" else image.convert("RGB")
        assert shot.width <= 1280 and shot.height <= 666
        frame = Image.new("RGB", (1280, 720), background)
        x, y = box if box is not None else ((1280 - shot.width) // 2, (666 - shot.height) // 2)
        frame.paste(shot, (x, y))
        self._footer(ImageDraw.Draw(frame), caption)
        path = self.root / f"capture-{len(self.frames)}.png"
        frame.save(path, compress_level=1)
        self.frames.append(path)
        self.times.append(ms)

    def attach(self, page):
        self.page = page
        self.pointer = (1020, 530)
        page.mouse.move(*self.pointer)

    def _frame(self, ms, pressed=False, preview=None):
        frame = Image.new("RGB", (1280, 720), "#1d1d1f")
        with Image.open(io.BytesIO(self.page.screenshot())) as shot:
            assert shot.size == (1280, 666)
            frame.paste(shot)
        draw = ImageDraw.Draw(frame)
        draw_pointer(draw, *self.pointer, pressed=pressed)
        self._footer(draw, self.caption)
        if preview:
            frame.save(Path(tempfile.gettempdir()) / f"autos-{self.episode.lower()}-{preview}.png")
        # Keep RGB frames off the heap while local inference workers are active.
        path = self.root / f"capture-{len(self.frames)}.png"
        frame.save(path, compress_level=1)
        self.frames.append(path)
        self.times.append(ms)

    def hold(self, caption, ms=1450, preview=None):
        self.caption = caption
        self.page.wait_for_timeout(190)
        self._frame(ms, preview=preview)

    def click(self, locator, caption=None):
        if caption:
            self.caption = caption
        locator.scroll_into_view_if_needed()
        box = locator.bounding_box()
        x, y = self.pointer
        tx = round(box["x"] + box["width"] / 2)
        ty = round(box["y"] + box["height"] / 2)
        for t in (.12, .38, .68, .91, 1):
            self.pointer = (round(x + (tx-x)*t), round(y + (ty-y)*t))
            self.page.mouse.move(*self.pointer)
            if t < 1:
                self._frame(50)
        self.page.mouse.down()
        try:
            self._frame(150, pressed=True)
        finally:
            self.page.mouse.up()

    def ask(self, text, caption):
        field = self.page.locator("#intent")
        self.click(field, caption)
        field.press("Control+a")
        for i in range(0, len(text), 2):
            self.page.keyboard.insert_text(text[i:i+2])
            self._frame(100 if i+2 < len(text) else 450)
        assert field.input_value() == text
        field.press("Enter")

    def save(self, destination, limit=1600 * 1024):
        destination = Path(destination)
        output = self.root / destination.name
        assert 14000 <= sum(self.times) <= 23000, sum(self.times)
        # One palette prevents static UI colors from shimmering between shots.
        samples = Image.new("RGB", (320, 180 * len(self.frames)))
        for i, path in enumerate(self.frames):
            with Image.open(path) as frame:
                samples.paste(frame.resize((320, 180), Image.Resampling.NEAREST), (0, i*180))
        for colors in (256, 160, 96, 64):
            palette = samples.quantize(colors)
            frames, delays = [], []
            previous = None
            for path, ms in zip(self.frames, self.times):
                with Image.open(path) as image:
                    frame = image.quantize(palette=palette, dither=Image.Dither.NONE)
                pixels = frame.tobytes()
                if pixels == previous:
                    delays[-1] += ms
                else:
                    frames.append(frame)
                    delays.append(ms)
                    previous = pixels
            frames[0].save(output, save_all=True, append_images=frames[1:],
                           duration=delays, loop=0, optimize=True)
            if output.stat().st_size < limit or colors == 64:
                break
        with Image.open(output) as movie:
            assert movie.size == (1280, 720)
            assert movie.n_frames == len(frames) and output.stat().st_size < 5 * 1024 * 1024
            duration = 0
            for i in range(movie.n_frames):
                movie.seek(i)
                movie.load()
                duration += movie.info["duration"]
            assert duration == sum(self.times)
            print(destination.name, movie.n_frames, "frames", duration, "ms",
                  output.stat().st_size, "bytes", flush=True)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(output, destination)
        self.frames.clear()
        self.times.clear()
