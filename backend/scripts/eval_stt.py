"""Character error rate of the speech-recognition settings on a folder of recordings.

    python scripts/eval_stt.py <dir>        (dir holds refs.tsv: "<file.wav>\t<reference text>")

Runs on CPU so it can be used next to the live server. Inside the app image on the demo machine:
    docker run --rm -v bits_app-models:/models -v "$PWD/clips:/clips" -e HF_HOME=/models/hf-cache \
        ishara-app python scripts/eval_stt.py /clips
"""

import csv
import re
import sys
import time
import unicodedata
from pathlib import Path

from faster_whisper import WhisperModel

MODEL = "kawtarBld/Morocco-Darija-STT-large-ct2"
PROMPT = "هادي محادثة بالدارجة المغربية فالصيدلية ولا عند الطبيب."
CONFIGS = {
    "current (beam 5, VAD)": dict(beam_size=5, vad_filter=True),
    "no VAD": dict(beam_size=5, vad_filter=False),
    "VAD + Darija prompt": dict(beam_size=5, vad_filter=True, initial_prompt=PROMPT),
}


def normalise(s: str) -> str:
    s = unicodedata.normalize("NFKC", s)
    s = re.sub(r"[ً-ْـ]", "", s)  # short vowels, tatweel
    s = re.sub(r"[إأآ]", "ا", s).replace("ة", "ه").replace("ى", "ي")
    s = re.sub(r"[^\w\s]", " ", s)
    return "".join(s.split())


def cer(ref: str, hyp: str) -> float:
    r, h = normalise(ref), normalise(hyp)
    d = list(range(len(h) + 1))
    for i, rc in enumerate(r, 1):
        prev, d[0] = d[0], i
        for j, hc in enumerate(h, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (rc != hc))
    return d[len(h)] / max(1, len(r))


def main(folder: Path) -> None:
    rows = list(csv.reader((folder / "refs.tsv").open(encoding="utf-8"), delimiter="\t"))
    model = WhisperModel(MODEL, device="cpu", compute_type="int8")
    for name, kwargs in CONFIGS.items():
        t0, errors = time.time(), []
        for file, ref in rows:
            segments, _ = model.transcribe(str(folder / file), language="ar", **kwargs)
            hyp = " ".join(s.text.strip() for s in segments)
            errors.append(cer(ref, hyp))
            print(f"  {name}: {ref}  →  {hyp}")
        print(f"{name:24s} mean CER {sum(errors) / len(errors):.3f}  ({time.time() - t0:.0f} s)\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
