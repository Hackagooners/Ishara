import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.stt import STT


class FakeSTT(STT):
    def __init__(self, ready=True, fail=False):
        super().__init__(Settings())
        self.model = object() if ready else None
        self.fail = fail
        self.calls = []

    def transcribe(self, audio, language=None):
        if self.fail:
            raise ValueError("bad audio")
        self.calls.append((audio, language))
        return {"text": "فين كاين الطبيب؟", "language": language or "ar"}


def client(stt: STT) -> TestClient:
    transport = httpx.MockTransport(lambda r: httpx.Response(500))
    return TestClient(create_app(Settings(), httpx.AsyncClient(transport=transport), stt))


def test_transcribe():
    stt = FakeSTT()
    with client(stt) as c:
        r = c.post("/api/transcribe", files={"audio": ("a.webm", b"abc", "audio/webm")})
        assert c.get("/api/health").json()["stt"] is True
    assert r.status_code == 200
    assert r.json() == {"text": "فين كاين الطبيب؟", "language": "ar"}
    assert stt.calls == [(b"abc", None)]


def test_transcribe_language():
    stt = FakeSTT()
    with client(stt) as c:
        c.post("/api/transcribe", files={"audio": ("a.webm", b"abc")}, data={"language": "fr"})
        r = c.post("/api/transcribe", files={"audio": ("a.webm", b"abc")}, data={"language": "en"})
    assert stt.calls == [(b"abc", "fr")]
    assert r.status_code == 400


def test_transcribe_not_ready():
    with client(FakeSTT(ready=False)) as c:
        r = c.post("/api/transcribe", files={"audio": ("a.webm", b"abc")})
    assert r.status_code == 503 and r.json()["error"]["code"] == "STT_UNAVAILABLE"


def test_transcribe_empty_and_unreadable():
    with client(FakeSTT()) as c:
        assert c.post("/api/transcribe", files={"audio": ("a.webm", b"")}).status_code == 400
    with client(FakeSTT(fail=True)) as c:
        r = c.post("/api/transcribe", files={"audio": ("a.webm", b"x")})
    assert r.status_code == 422 and r.json()["error"]["code"] == "UNREADABLE_AUDIO"
