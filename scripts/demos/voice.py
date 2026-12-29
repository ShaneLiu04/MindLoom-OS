"""Film a conversation with the desktop: one key to begin, then speech only.

The person's voice is synthetic and fed in as the microphone, so every run is the same. That makes
it repeatable; it does not test a physical microphone, room echo or accents.
"""
from contextlib import contextmanager
from fractions import Fraction
from pathlib import Path
from tempfile import TemporaryDirectory, TemporaryFile
import base64
import io
import json
import os
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
CHECK = "--check" in sys.argv
TAKE = "--take" in sys.argv  # keep full-size frames, separate voices and step times for scripts/demos/video.py
VOICES = ROOT / "build/takes/voices"
SERVER = """
import {createAppServer} from './agentic-os/server/index.js';
const [media,back,mind]=process.argv.slice(3).map(Number);
const app=createAppServer({system:true,isolated:true,craft:false,...media?{}:{media:false},
  workspaceDir:process.argv[1],dataDir:process.argv[2],llmOptions:{offline:true},mind:!!mind,
  ...back?{now:()=>Date.now()-back*3600000}:{}});
app.server.listen(0,'127.0.0.1',async()=>{const s=app.space;await s.scanning;
  while(media&&(s.scanning||[...s.docs.values()].filter(d=>d.media).length<media))await new Promise(r=>setTimeout(r,250));
  console.log(app.server.address().port);});
process.stdin.once('data',()=>{app.server.close(()=>process.exit(0));app.server.closeAllConnections();});
"""
STAGE = """
(() => {
  if (!navigator.mediaDevices) return;
  const stage = window.stage = {voices: {}, tracks: {}, mouse: 0};
  for (const type of ['mousemove', 'mousedown', 'click']) addEventListener(type, e => { if (e.isTrusted && !(e.type === 'click' && e.detail === 0)) stage.mouse++; }, true);
  const connect = AudioNode.prototype.connect;
  let context, mic, tap;
  const ready = () => {
    if (context) return;
    context = new AudioContext();
    mic = context.createMediaStreamDestination();
  };
  // Mirror whatever reaches the loudspeaker so both sides can be recorded separately.
  AudioNode.prototype.connect = function(target, ...rest) {
    if (target instanceof AudioDestinationNode && this.context !== context) {
      tap ||= this.context.createMediaStreamDestination();
      connect.call(this, tap);
    }
    return connect.call(this, target, ...rest);
  };
  navigator.mediaDevices.getUserMedia = async wanted => {
    if (wanted.video) throw new Error('camera requested');
    ready();
    await context.resume();
    stage.wanted = wanted.audio;
    return mic.stream.clone();
  };
  // Voices are prepared on the first page and survive the move to Talk.
  stage.load = async (name, text) => {
    const csrf = document.cookie.match(/autos_system_csrf=([^;]+)/)[1];
    const res = await fetch('/api/talk', {method: 'POST', headers: {'content-type': 'application/json', 'x-matrix-csrf': csrf},
      body: JSON.stringify({action: 'say', text})});
    if (!res.ok) throw new Error(await res.text());
    const bytes = new Uint8Array(await res.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    sessionStorage.setItem('voice:' + name, btoa(binary));
  };
  stage.decode = async () => {
    ready();
    for (const key of Object.keys(sessionStorage).filter(k => k.startsWith('voice:')))
      stage.voices[key.slice(6)] = await context.decodeAudioData(Uint8Array.from(atob(sessionStorage.getItem(key)), c => c.charCodeAt(0)).buffer);
  };
  stage.speak = (name, rate = .9) => {
    const source = context.createBufferSource();
    source.buffer = stage.voices[name];
    source.playbackRate.value = rate;
    source.connect(mic);
    source.start();
    stage.at = performance.now();
    stage.steps.push({action: 'speak', began: Date.now(), ended: Date.now() + source.buffer.duration / rate * 1000, text: name});
    return source.buffer.duration / rate;
  };
  stage.record = () => {
    for (const [name, stream] of [['you', mic.stream], ['autos', tap.stream]]) {
      const recorder = new MediaRecorder(stream, {mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 96000});
      const track = stage.tracks[name] = {recorder, parts: []};
      recorder.ondataavailable = e => track.parts.push(e.data);
      recorder.onstart = () => { track.start = Date.now() / 1000; };
      recorder.start(250);
    }
  };
  stage.finish = async () => {
    const out = {};
    for (const [name, {recorder, parts, start}] of Object.entries(stage.tracks)) {
      await new Promise(done => { recorder.onstop = done; recorder.stop(); });
      const url = await new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(new Blob(parts)); });
      out[name] = {start, data: url.split(',')[1]};
    }
    return out;
  };
  // When each request to the conversation service began and ended, on the wall clock.
  stage.steps = [];
  const send = window.fetch;
  window.fetch = async (url, options) => {
    const began = Date.now(), res = await send(url, options);
    let action = '';
    try { action = JSON.parse(options?.body).action; } catch { /* audio */ }
    if (String(url).startsWith('/api/talk') && action) {
      const step = {action, began, ended: Date.now()};
      stage.steps.push(step);
      if (['answer', 'preview', 'finish'].includes(action)) void res.clone().json().then(j => { step.text = j.text; step.understood = j.answer?.understood; }).catch(() => {});
    }
    return res;
  };
  stage.marks = () => performance.getEntriesByType('mark').filter(m => m.name.startsWith('talk:')).map(m => ({mark: m.name.slice(5), at: performance.timeOrigin + m.startTime}));
  stage.since = name => { const m = performance.getEntriesByName(name).filter(e => e.startTime > stage.at)[0]; return m && Math.round(m.startTime - stage.at); };
})();
"""

if TAKE:
    STAGE = STAGE.replace("rate = .9", "rate = 1")  # these voices are already at speaking pace


def lane(source, rate):
    """One speaker on the clock. The recorder writes nothing while a stream is silent, so every piece goes to its
    own timestamp; joining the pieces end to end would pull later sentences forward."""
    import av
    import numpy as np
    out = np.zeros(0, "float32")
    with av.open(source) as box:
        turn = av.AudioResampler("fltp", "mono", rate)
        for packet in box.decode(audio=0):
            at = round(float(packet.pts * packet.time_base) * rate)
            for part in turn.resample(packet):
                wave = part.to_ndarray()[0]
                if at + len(wave) > len(out):
                    out = np.pad(out, (0, at + len(wave) - len(out) + rate * 5))
                out[at:at + len(wave)] = wave
                at += len(wave)
    return out


def in_step(captions, begin, wave, rate):
    """Whenever the picture says the person is speaking, the person must be audible."""
    import numpy as np
    for at, who, text in captions:
        if who == "you":
            heard = wave[round((at - begin) * rate):round((at - begin + 1.6) * rate)]
            assert len(heard) and np.sqrt((heard ** 2).mean()) > .01, f"no voice under {text['zh']}"


class Film:
    """Timestamped browser frames plus one audio lane per speaker. Nothing is sped up or cut."""
    def __init__(self, page, out):
        self.out, self.frames, self.captions = out, [], []
        self.store = TemporaryFile()  # pictures wait on disk: the models need the memory
        self.cdp = page.context.new_cdp_session(page)
        self.cdp.on("Page.screencastFrame", self.frame)
        self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 94, "everyNthFrame": 1})

    def frame(self, event):
        self.keep(event["metadata"]["timestamp"], base64.b64decode(event["data"]))
        self.cdp.send("Page.screencastFrameAck", {"sessionId": event["sessionId"]})

    def keep(self, at, picture):
        self.store.seek(0, 2)
        self.frames.append((at, (self.store.tell(), len(picture))))
        self.store.write(picture)

    def picture(self, where):
        if isinstance(where, bytes):
            return where
        self.store.seek(where[0])
        return self.store.read(where[1])

    def hold(self, picture, seconds):
        """End on a still that is not the browser: the exported file, as another program shows it."""
        self.still = (self.frames[-1][0] + .05, picture, seconds)

    def take(self, audio, steps):
        """The raw material: every frame, one track per speaker, and when each internal step began and ended."""
        out = ROOT / "build/takes" / self.out.name
        shutil.rmtree(out, ignore_errors=True)
        out.mkdir(parents=True)
        for n, (_, where) in enumerate(self.frames):
            (out / f"{n:05d}.jpg").write_bytes(self.picture(where))
        for name, track in audio.items():
            (out / f"{name}.webm").write_bytes(base64.b64decode(track["data"]))
        (out / "take.json").write_text(json.dumps({"frames": [t for t, _ in self.frames], "captions": self.captions, "steps": steps,
            "audio": {name: track["start"] for name, track in audio.items()}}, ensure_ascii=False), encoding="utf8")
        print("take", out.name, len(self.frames), "frames", f"{self.frames[-1][0] - self.captions[0][0]:.1f}s")

    def save(self, audio, folder):
        import av
        import numpy as np
        rate, fps = 48000, 24
        if still := getattr(self, "still", None):
            at = max(still[0], self.captions[-1][0])
            self.frames = [f for f in self.frames if f[0] < at] + [(at, still[1]), (at + still[2], still[1])]
        begin, end = self.captions[0][0], self.frames[-1][0]
        total, lanes = int((end - begin) * rate), {}
        for name, track in audio.items():
            lead = max(0, int((track["start"] - begin) * rate))
            wave = np.concatenate([np.zeros(lead, "float32"), lane(io.BytesIO(base64.b64decode(track["data"])), rate)])[:total]
            lanes[name] = np.pad(wave, (0, total - len(wave)))
        in_step(self.captions, begin, lanes["you"], rate)
        step = rate // fps
        level = {n: np.sqrt(np.add.reduceat(w ** 2, np.arange(0, total - step, step)) / step) for n, w in lanes.items()}
        mix = np.stack([lanes["you"] * .95 + lanes["autos"] * .8] * 2).clip(-1, 1).astype("float32")
        fonts = Path(os.environ["WINDIR"]) / "Fonts"
        for language, suffix, face, you, system in (("en", "", "seguisb.ttf", "YOU", "SYSTEM"), ("zh", ".zh-CN", "msyhbd.ttc", "你", "灵犀")):
            font, small = ImageFont.truetype(str(fonts / face), 20), ImageFont.truetype(str(fonts / ("segoeuib.ttf" if language == "en" else face)), 13)
            film = folder / f"{language}.mp4"
            stills = self.render(film, level, mix, begin, fps, rate, language, font, small, (you, system))
            self.gif(stills, folder / f"{language}.gif", 5 / fps)
            for kind in ("mp4", "gif"):
                target = self.out.with_name(f"{self.out.name}{suffix}.{kind}")
                shutil.copyfile(folder / f"{language}.{kind}", target)
                print(target.name, f"{len(level['you']) / fps:.1f}s", target.stat().st_size, "bytes")

    def render(self, path, level, mix, begin, fps, rate, language, font, small, names):
        import av
        import numpy as np
        movie = av.open(str(path), "w", options={"movflags": "+faststart"})
        video = movie.add_stream("libx264", rate=fps, options={"crf": "22", "preset": "medium", "threads": "4"})
        video.width, video.height, video.pix_fmt = 1280, 720, "yuv420p"
        sound = movie.add_stream("aac", rate=rate)
        sound.layout = "stereo"
        at, stills, cache = 0, [], None
        for n in range(len(level["you"])):
            now = begin + n / fps
            while at + 1 < len(self.frames) and self.frames[at + 1][0] <= now:
                at, cache = at + 1, None
            if cache is None:
                cache = Image.open(io.BytesIO(self.picture(self.frames[at][1]))).convert("RGB")
            picture = Image.new("RGB", (1280, 720), "#1d1d1f")
            picture.paste(cache.crop((0, 0, 1280, 666)))
            draw = ImageDraw.Draw(picture)
            who, text = next(((w, c[language]) for t, w, c in reversed(self.captions) if t <= now), ("", ""))
            draw.text((26, 693), text, anchor="lm", font=font, fill="#7db8ff" if who == "you" else "white")
            for row, (name, tone, label) in enumerate([("you", "#4da3ff", names[0]), ("autos", "#d8d8dd", names[1])]):
                y = 681 + row * 24
                draw.text((1018, y), label, anchor="rm", font=small, fill=tone)
                for k in range(58):
                    value = level[name][n - 57 + k] if n - 57 + k >= 0 else 0
                    h = max(1, min(10, value * 75))
                    draw.rectangle((1030 + k * 4, y - h, 1032 + k * 4, y + h), fill=tone if h > 1 else "#55555b")
            for packet in video.encode(av.VideoFrame.from_image(picture)):
                movie.mux(packet)
            if n % 5 == 0:
                still = io.BytesIO()  # a long take does not fit in memory as raw pixels
                picture.resize((960, 540), Image.Resampling.LANCZOS).save(still, "PNG", compress_level=1)
                stills.append(still)
        for k in range(0, mix.shape[1], 1024):
            block = av.AudioFrame.from_ndarray(np.ascontiguousarray(mix[:, k:k + 1024]), "fltp", "stereo")
            block.sample_rate, block.pts, block.time_base = rate, k, Fraction(1, rate)
            for packet in sound.encode(block):
                movie.mux(packet)
        for stream in (video, sound):
            for packet in stream.encode():
                movie.mux(packet)
        movie.close()
        return stills

    @staticmethod
    def gif(stills, path, seconds):
        sample = Image.new("RGB", (240, 135 * len(stills[::8])))
        for i, still in enumerate(stills[::8]):
            sample.paste(Image.open(still).resize((240, 135)), (0, 135 * i))
        # Small coloured labels would otherwise be averaged into the grey around them.
        accents = ("#a3340b", "#ffe6dc", "#c4320a", "#ff3b30", "#146c36", "#dcf5e4", "#fff4d6", "#0066d6", "#007aff", "#7db8ff", "#d9eaff", "#4a1f10", "#42351a", "#123a66")
        swatch = ImageDraw.Draw(sample)
        for i, tone in enumerate(accents):
            swatch.rectangle((i * 16, 0, i * 16 + 15, 134), fill=tone)
        palette = sample.quantize(236)
        frames = (Image.open(still).quantize(palette=palette, dither=Image.Dither.NONE) for still in stills)
        next(frames).save(path, save_all=True, append_images=frames, duration=round(seconds * 1000), loop=0, optimize=True)


class Conversation:
    def __init__(self, page, film, lines):
        self.page, self.film, self.lines = page, film, lines
        self.times = {}

    def note(self, en, zh, who="system"):
        if self.film:
            self.film.captions.append((self.page.evaluate("Date.now()/1000"), who, {"en": en, "zh": zh}))

    def begin(self, en, zh):
        """Home, one key, and the desktop is listening."""
        self.note(en, zh)
        self.page.wait_for_timeout(1500)
        self.page.keyboard.press("F9")
        self.page.wait_for_url("**/talk.html*")
        expect(self.page.locator("#caption")).to_have_text("在听")
        assert self.page.evaluate("stage.wanted.echoCancellation") is True
        self.page.evaluate("stage.decode()")
        if self.film:
            self.page.evaluate("stage.record()")
        self.page.wait_for_timeout(500)

    def say(self, name):
        """Speak a line. Its translation is the caption, so the viewer reads what was said."""
        zh, en = self.lines[name]
        self.turn = self.page.locator(".answer").count()
        self.note(f"“{en}”", f"「{zh}」", "you")
        self.length = self.page.evaluate("n => stage.speak(n)", name)

    def hear(self, sentence=0):
        """Wait until the reply to the last line is speaking its nth sentence."""
        self.page.wait_for_function("([n,i]) => document.querySelectorAll('.answer')[n]?.querySelectorAll('span')[i]?.className==='now'",
                                    arg=[self.turn, sentence], polling=30)

    def quiet(self, pause=350):
        self.page.wait_for_function("() => document.body.dataset.phase!=='speaking'")
        self.page.wait_for_timeout(pause)

    def ask(self, name):
        self.say(name)
        self.hear()

    def approve(self, name="yes"):
        """The request has been read back in full. Only then does yes mean yes."""
        self.quiet(250)
        card = self.page.locator(".proposal").last
        expect(card.locator("small")).to_contain_text("等你确认")
        self.ask(name)
        expect(card).to_have_class("proposal done")

    @property
    def last(self):
        return self.page.locator(".answer").nth(self.turn)

    def since(self, label, mark):
        self.page.wait_for_function("m => stage.since(m)", arg=mark)
        self.times[label] = self.page.evaluate("m => stage.since(m)", mark)
        return self.times[label]

    def api(self, path, body=None):
        return self.page.evaluate("""async ([path, body]) => {
          const csrf = document.cookie.match(/autos_system_csrf=([^;]+)/)[1];
          const res = await fetch(path, body ? {method: 'POST', headers: {'content-type': 'application/json', 'x-matrix-csrf': csrf}, body: JSON.stringify(body)} : {});
          return res.json(); }""", [path, body])


def stop(server):
    server.stdin.write("close\n")
    server.stdin.flush()
    try:
        server.wait(timeout=10)
    except subprocess.TimeoutExpired:
        server.kill()


class Typed:
    """The same conversation without a page, to leave something behind for the next day."""
    def __init__(self, url):
        import http.cookiejar
        import urllib.request
        self.url, self.jar = url, http.cookiejar.CookieJar()
        self.open = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(self.jar)).open
        self.request = urllib.request.Request
        self.open(url).read()

    def api(self, path, body=None):
        csrf = next(c.value for c in self.jar if c.name.endswith("_csrf"))
        return json.loads(self.open(self.request(self.url + path, None if body is None else json.dumps(body).encode(), {"content-type": "application/json", "x-matrix-csrf": csrf})).read())

    def ready(self):
        import time
        self.api("/api/talk", {"action": "state"})
        while not self.api("/api/mind")["ready"]:
            time.sleep(.4)

    def say(self, text):
        return self.api("/api/talk", {"action": "answer", "text": text})["answer"]


def perform(name, lines, sources, scene, before=None, media=0, theme="light", mind=False, earlier=None, shut=None):
    """Run one scene against an isolated service. `sources` copies files; `before` prepares history.

    `earlier` runs against a service whose clock is a day behind and which is then stopped. Only the clock is
    set back: what it leaves behind is read by the second service exactly as a restart would read it."""
    with TemporaryDirectory(prefix=f"mindloom-{name}-", ignore_cleanup_errors=True) as tmp, sync_playwright() as pw:
        folder = Path(tmp)
        source = folder / "sources"
        sources(source)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("AGENTICOS_", "OPENAI_", "OLLAMA_"))}
        def start(back=0):
            return subprocess.Popen(["node", "--input-type=module", "-e", SERVER, str(source), str(folder / "db"), str(media), str(back), str(int(mind))],
                                    cwd=ROOT, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        if earlier:
            server = start(24)
            earlier(Typed(f"http://127.0.0.1:{int(server.stdout.readline())}"), source)
            stop(server)
            if shut:
                shut(source)
        server = start()
        chrome = pw.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required", *(["--force-device-scale-factor=2"] if TAKE else [])])
        page, errors = None, []
        try:
            url = f"http://127.0.0.1:{int(server.stdout.readline())}"
            page = chrome.new_context(viewport={"width": 1280, "height": 720 if TAKE else 666}, color_scheme=theme, device_scale_factor=2 if TAKE else 1).new_page()
            page.set_default_timeout(30000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.add_init_script(STAGE)
            page.goto(url)
            talk = Conversation(page, None, lines)
            if before:
                before(talk, source)
                page.goto(url)
            for key, (text, _) in lines.items():
                spoken = VOICES / f"{text}.wav"
                if TAKE and spoken.exists():
                    page.evaluate("([n,b]) => sessionStorage.setItem('voice:' + n, b)", [key, base64.b64encode(spoken.read_bytes()).decode()])
                else:
                    page.evaluate("([n,t]) => stage.load(n,t)", [key, text])
            if mind:  # a film should not begin while the model is still being read from disk
                page.evaluate("fetch('/api/talk', {method: 'POST', headers: {'content-type': 'application/json', 'x-matrix-csrf': document.cookie.match(/autos_system_csrf=([^;]+)/)[1]}, body: JSON.stringify({action: 'state'})})")
                for _ in range(200):
                    if talk.api("/api/mind")["ready"]:
                        break
                    page.wait_for_timeout(500)
                assert talk.api("/api/mind")["ready"], "the model did not load"
            page.wait_for_timeout(600)
            files = {p: p.read_bytes() for p in source.rglob("*") if p.is_file()}
            if not CHECK:
                talk.film = Film(page, ROOT / "docs/demos" / name)
            scene(talk, source)
            page.wait_for_timeout(1300)
            assert page.evaluate("stage.mouse") == 0, "the scene used a mouse"
            assert {p: p.read_bytes() for p in files} == files, "a source file changed"
            if talk.film:
                talk.film.cdp.send("Page.stopScreencast")
                steps = page.evaluate("({steps: stage.steps, marks: stage.marks()})")
                audio = page.evaluate("stage.finish()")
            page.set_viewport_size({"width": 390, "height": 844})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), "horizontal overflow at 390px"
            page.keyboard.press("F9")
            expect(page.locator("#orb")).to_have_attribute("aria-pressed", "false")
            assert not errors, errors
            print(json.dumps(talk.times, ensure_ascii=False, indent=1))
            print(f"PASS: {name}, one key and no mouse")
        except Exception:
            (ROOT / "build").mkdir(exist_ok=True)
            page.screenshot(path=ROOT / f"build/{name}-failure.png")
            print(page.locator("main").inner_text(), errors, sep="\n")
            if mind and server.poll() is None:
                print(page.evaluate("fetch('/api/mind').then(r => r.text())"))
            if server.poll() is not None:
                print("the service stopped with", server.returncode)
            raise
        finally:
            chrome.close()
            stop(server)
        if talk.film:  # the browser and the models have given their memory back by now
            talk.film.take(audio, steps) if TAKE else talk.film.save(audio, folder)


def project(target):
    shutil.copytree(ROOT / "agentic-os/canvas-examples", target)


def footage(target):
    target.mkdir(parents=True, exist_ok=True)
    for name in ("C001.mp4", "P001.jpg", "P002.jpg", "P003.jpg"):
        shutil.copy(ROOT / "agentic-os/media-examples" / name, target)
    shutil.copy(ROOT / "agentic-os/media-library/C002.mp4", target)
