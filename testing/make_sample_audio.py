"""Write a spoken Telugu sample with the Sarvam voice service.

The test-call console records speech in the browser; automation cannot press
the microphone, so this produces the same kind of audio a caller would speak
and feeds it to the API through the signed-in browser session instead.

Usage:  python testing/make_sample_audio.py
"""

from __future__ import annotations

import base64
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "Backend"))

from app.integrations import sarvam  # noqa: E402

LINE = "నమస్కారం, నా పాలసీ రిన్యువల్ మొత్తం ఎంత?"
OUT = Path(__file__).resolve().parent / "samples" / "telugu.wav"


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    result = sarvam.synthesize(LINE, language="te-IN")
    if not result.ok:
        print(f"TTS failed: {result.error}")
        return 1

    audios = result.data.get("audios") or []
    if not audios:
        print("TTS returned no audio.")
        return 1

    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = base64.b64decode(audios[0])
    OUT.write_bytes(data)
    print(f"wrote {OUT} ({len(data)} bytes, header {data[:4]!r})")
    print(f"line: {LINE}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
