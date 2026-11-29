"""Client for the local Golha Darija TTS server (Chatterbox Multilingual + Darija LoRA)."""

import struct

import httpx

from .config import Settings


class TTSError(Exception):
    pass


def _parse_wav(b: bytes) -> tuple[bytes, bytes]:
    if len(b) < 12 or b[0:4] != b"RIFF" or b[8:12] != b"WAVE":
        raise TTSError("not a RIFF/WAVE file")
    fmt = data = None
    off = 12
    while off + 8 <= len(b):
        cid = b[off : off + 4]
        size = struct.unpack("<I", b[off + 4 : off + 8])[0]
        start, end = off + 8, min(off + 8 + size, len(b))
        if cid == b"fmt ":
            fmt = b[start:end]
        elif cid == b"data":
            data = b[start:end]
        off = end + size % 2  # chunks are word-aligned
    if fmt is None or data is None:
        raise TTSError("wav missing fmt or data chunk")
    return fmt, data


def concat_wav(files: list[bytes]) -> bytes:
    """Join WAV files that share one format into a single WAV."""
    fmt: bytes | None = None
    pcm = bytearray()
    for i, f in enumerate(files):
        part_fmt, part_data = _parse_wav(f)
        if fmt is None:
            fmt = part_fmt
        elif part_fmt != fmt:
            raise TTSError(f"part {i}: wav format differs")
        pcm += part_data
    if fmt is None:
        raise TTSError("no audio")
    header = b"RIFF" + struct.pack("<I", 4 + 8 + len(fmt) + 8 + len(pcm)) + b"WAVE"
    return (
        header
        + b"fmt "
        + struct.pack("<I", len(fmt))
        + fmt
        + b"data"
        + struct.pack("<I", len(pcm))
        + bytes(pcm)
    )


async def is_ready(settings: Settings, client: httpx.AsyncClient) -> bool:
    if not settings.tts_url:
        return False
    try:
        resp = await client.get(f"{settings.tts_url}/health", timeout=2)
        return resp.status_code == 200 and bool(resp.json().get("ready"))
    except Exception:
        return False


async def synthesize(text: str, settings: Settings, client: httpx.AsyncClient) -> bytes:
    """Return one WAV for the whole text. Raises TTSError when TTS is off or fails."""
    if not settings.tts_url:
        raise TTSError("tts disabled")
    try:
        prep = await client.post(f"{settings.tts_url}/prepare", json={"text": text}, timeout=30)
        prep.raise_for_status()
        parts = [p for p in prep.json().get("parts", []) if p.get("text")]
        wavs = []
        for p in parts:
            resp = await client.post(
                f"{settings.tts_url}/synth",
                json={
                    "text": p["text"],
                    "language_id": p.get("language_id", "ar"),
                    "temperature": settings.tts_temperature,
                },
                timeout=120,
            )
            resp.raise_for_status()
            wavs.append(resp.content)
    except httpx.HTTPError as exc:
        raise TTSError(str(exc)) from exc
    return concat_wav(wavs)
