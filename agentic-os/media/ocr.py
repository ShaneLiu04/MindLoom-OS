"""Bounded one-shot local OCR for an explicit region snapshot (PNG or JPEG bytes)."""
import io
import json
import sys

if hasattr(sys.stdin, "reconfigure"):
    sys.stdin.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def main():
    raw = sys.stdin.buffer.read(8388609)
    if len(raw) < 8 or len(raw) > 8388608:
        print(json.dumps({"lines": [], "text": ""}))
        return 0
    try:
        import numpy as np
        from PIL import Image
        from rapidocr_onnxruntime import RapidOCR
        image = Image.open(io.BytesIO(raw)).convert("RGB")
        if image.width < 8 or image.height < 8 or image.width > 4096 or image.height > 4096:
            print(json.dumps({"lines": [], "text": ""}))
            return 0
        result, _ = RapidOCR()(np.array(image))
        lines = []
        for item in (result or [])[:80]:
            text = str(item[1] if len(item) > 1 else "").strip()
            if not text:
                continue
            score = float(item[2]) if len(item) > 2 else 0.0
            lines.append({"text": text[:200], "score": round(score, 3)})
        print(json.dumps({"lines": lines, "text": "\n".join(l["text"] for l in lines)[:4000]},
                         ensure_ascii=False))
    except Exception:
        print(json.dumps({"lines": [], "text": ""}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
