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
