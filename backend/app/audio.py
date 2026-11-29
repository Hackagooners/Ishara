"""Compress speech for the network: WAV → Opus in WebM (about 10× smaller, ~35 ms)."""

import io
import logging

log = logging.getLogger("ishara.audio")


def wav_to_opus(wav: bytes, bitrate: int = 32000) -> bytes | None:
    """Opus/WebM version of a WAV, or None if it cannot be encoded (the caller sends the WAV)."""
    try:
        import av

        src = av.open(io.BytesIO(wav))
        out_buf = io.BytesIO()
        out = av.open(out_buf, "w", format="webm")
        rate = src.streams.audio[0].rate
        stream = out.add_stream("libopus", rate=rate if rate in (8000, 12000, 16000, 24000, 48000) else 48000)
        stream.bit_rate = bitrate
        for frame in src.decode(audio=0):
            frame.pts = None
            for packet in stream.encode(frame):
                out.mux(packet)
        for packet in stream.encode(None):
            out.mux(packet)
        out.close()
        src.close()
        return out_buf.getvalue()
    except Exception as exc:
        log.warning("opus encoding failed, sending wav: %s", exc)
        return None
