"""Persistent local streaming ASR worker: PCM16 16 kHz chunks -> partial/final text.

Uses SenseVoice-Small int8 when present (low-latency partial), otherwise falls back to
the already-downloaded faster-whisper tiny model. Never reads files, network or shell.
"""
import base64
import json
import os
import sys
import time
from pathlib import Path

if os.name == "nt":
    os.environ.setdefault("CT2_USE_MKL", "0")
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

RATE = 16000
MAX_BYTES = 520000
if hasattr(sys.stdin, "reconfigure"):
    sys.stdin.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

from speech import converter  # noqa: E402


def emit(message):
    sys.stdout.write(json.dumps(message, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def load_recognizer(whisper_dir: Path, sensevoice_dir: Path):
    started = time.perf_counter()
    lang_env = os.getenv("AUTOS_ASR_LANGUAGE", "").strip().lower() or "zh"
    if (sensevoice_dir / "model.int8.onnx").is_file() and (sensevoice_dir / "tokens.txt").is_file():
        import sherpa_onnx

        language = lang_env if lang_env in ("zh", "en", "ja", "ko", "yue") else ""
        recognizer = sherpa_onnx.OfflineRecognizer.from_sense_voice(
            model=str(sensevoice_dir / "model.int8.onnx"),
            tokens=str(sensevoice_dir / "tokens.txt"),
            num_threads=2,
            language=language,
            use_itn=True,
            debug=False,
        )
        return "sensevoice", language, lambda audio: _sense(recognizer, audio) if audio is not None else "", started
    import numpy as np
    from faster_whisper import WhisperModel

    for filename in ("model.bin", "tokenizer.json", "config.json"):
        if not (whisper_dir / filename).is_file():
            raise FileNotFoundError(str(whisper_dir / filename))
    model = WhisperModel(str(whisper_dir), device="cpu", compute_type="int8",
                         cpu_threads=3, local_files_only=True)
    language = None if lang_env == "auto" else lang_env

    def whisper(audio):
        if audio is None or len(audio) == 0:
            return ""
        stream, _ = model.transcribe(audio, language=language, word_timestamps=False,
                                     condition_on_previous_text=False, temperature=0, beam_size=1)
        return "".join(segment.text for segment in stream)

    return "whisper", lang_env, whisper, started


def _sense(recognizer, audio):
    stream = recognizer.create_stream()
    stream.accept_waveform(RATE, audio)
    recognizer.decode_stream(stream)
    return stream.result.text.strip()


def decode_pcm(raw: bytes):
    import numpy as np

    if len(raw) < 320:
        return None
    audio = np.frombuffer(raw[: len(raw) - (len(raw) % 2)], dtype="<i2").astype("float32") / 32768.0
    if len(audio) > RATE * 16:
        audio = audio[: RATE * 16]
    return audio


def main():
    whisper_dir = Path(sys.argv[1])
    sensevoice_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("")
    try:
        engine, language, recognize, started = load_recognizer(whisper_dir, sensevoice_dir)
    except Exception as error:  # startup failure is reported once; Node falls back or fails politely
        emit({"type": "error", "error": f"本地语音模型不可用: {error}"})
        return 1
    emit({"type": "ready", "engine": engine, "language": language,
          "loadMs": round((time.perf_counter() - started) * 1000)})

    buffers = {}

    def clean(text):
        value = (text or "").strip()
        if not value:
            return ""
        try:
            value = converter().convert(value)
        except Exception:
            pass
        return " ".join(value.split())

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            request = json.loads(line)
        except Exception:
            continue
        kind = request.get("type")
        ident = str(request.get("id") or "")
        req = request.get("req")
        if kind == "begin":
            buffers.pop(ident, None)
            buffers[ident] = bytearray()
        elif kind == "cancel":
            buffers.pop(ident, None)
        elif kind == "audio":
            buffer = buffers.setdefault(ident, bytearray())
            try:
                chunk = base64.b64decode(request.get("pcm") or "", validate=True)
            except Exception:
                chunk = b""
            if chunk and len(buffer) < MAX_BYTES:
                buffer.extend(chunk[: max(0, MAX_BYTES - len(buffer))])
        elif kind == "preview":
            try:
                audio = decode_pcm(bytes(buffers.get(ident, b"")))
                text = clean(recognize(audio)) if audio is not None else ""
                emit({"type": "preview", "req": req, "text": text[:128]})
            except Exception:
                emit({"type": "preview", "req": req, "text": ""})
        elif kind == "finish":
            raw = bytes(buffers.pop(ident, b""))
            try:
                audio = decode_pcm(raw)
                if audio is None:
                    emit({"type": "finish", "req": req, "text": ""})
                else:
                    emit({"type": "finish", "req": req, "text": clean(recognize(audio))})
            except Exception as error:
                emit({"type": "finish", "req": req, "error": f"本地转写失败: {error}"})


if __name__ == "__main__":
    raise SystemExit(main() or 0)
