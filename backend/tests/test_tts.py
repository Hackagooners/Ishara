import struct

import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.tts import concat_wav


def wav(pcm: bytes, rate: int = 24000) -> bytes:
    fmt = struct.pack("<HHIIHH", 1, 1, rate, rate * 2, 2, 16)
    body = b"WAVE" + b"fmt " + struct.pack("<I", len(fmt)) + fmt + b"data" + struct.pack("<I", len(pcm)) + pcm
    return b"RIFF" + struct.pack("<I", len(body)) + body


def golha(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/health":
        return httpx.Response(200, json={"ready": True})
    if request.url.path == "/prepare":
        return httpx.Response(200, json={"parts": [{"text": "a", "language_id": "ar"}, {"text": "b"}]})
    if request.url.path == "/synth":
        return httpx.Response(200, content=wav(b"\x01\x00" if b'"a"' in request.content else b"\x02\x00"))
    return httpx.Response(404)


def client(settings: Settings, handler=golha) -> TestClient:
    return TestClient(create_app(settings, httpx.AsyncClient(transport=httpx.MockTransport(handler))))


def test_concat_joins_pcm():
    out = concat_wav([wav(b"\x01\x00"), wav(b"\x02\x00")])
    assert out == wav(b"\x01\x00\x02\x00")


def test_concat_rejects_mixed_formats():
    try:
        concat_wav([wav(b"\x00\x00", 24000), wav(b"\x00\x00", 16000)])
    except Exception as exc:
        assert "format" in str(exc)
    else:
        raise AssertionError("expected an error")


def test_speak_returns_one_wav():
    with client(Settings(tts_url="http://tts")) as c:
        r = c.post("/api/speak", json={"text": "مرحبا"})
        assert c.get("/api/health").json()["tts"] is True
    assert r.status_code == 200
    assert r.headers["content-type"] == "audio/wav"
    assert r.content == wav(b"\x01\x00\x02\x00")


def test_speak_disabled_is_503():
    with client(Settings()) as c:
        r = c.post("/api/speak", json={"text": "مرحبا"})
    assert r.status_code == 503 and r.json()["error"]["code"] == "TTS_UNAVAILABLE"


def test_speak_upstream_error_is_503():
    with client(Settings(tts_url="http://tts"), lambda r: httpx.Response(500)) as c:
        r = c.post("/api/speak", json={"text": "مرحبا"})
        assert c.get("/api/health").json()["tts"] is False
    assert r.status_code == 503


def sine_wav(seconds: float = 0.5, rate: int = 24000) -> bytes:
    import math

    pcm = b"".join(
        struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / rate)))
        for i in range(int(seconds * rate))
    )
    return wav(pcm, rate)


def test_speak_sends_opus_when_accepted():
    def golha_sine(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/prepare":
            return httpx.Response(200, json={"parts": [{"text": "a", "language_id": "ar"}]})
        return httpx.Response(200, content=sine_wav())

    with client(Settings(tts_url="http://tts"), golha_sine) as c:
        r = c.post("/api/speak", json={"text": "مرحبا"}, headers={"Accept": "audio/webm, audio/wav;q=0.5"})
        plain = c.post("/api/speak", json={"text": "مرحبا"})
    assert r.headers["content-type"] == "audio/webm"
    assert r.content[:4] == b"\x1a\x45\xdf\xa3"  # EBML (WebM) header
    assert len(r.content) < len(plain.content) / 3
    assert plain.headers["content-type"] == "audio/wav"


def test_opus_falls_back_to_none_on_bad_input():
    from app.audio import wav_to_opus

    assert wav_to_opus(b"not audio") is None
