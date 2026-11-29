import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

SIGNS = [
    {"gloss": "ANA", "ar": "أنا", "fr": "moi"},
    {"gloss": "BGHIT", "ar": "بغيت", "fr": "je veux"},
    {"gloss": "MA", "ar": "الما", "fr": "de l'eau"},
]


def make_client(settings: Settings, handler=None) -> TestClient:
    transport = httpx.MockTransport(handler or (lambda r: httpx.Response(500)))
    return TestClient(create_app(settings, httpx.AsyncClient(transport=transport)))


def deepseek_reply(content: str):
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/chat/completions"
        assert request.headers["authorization"] == "Bearer k"
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    return handler


def test_health():
    with make_client(Settings()) as c:
        assert c.get("/api/health").json() == {"status": "ok", "llm": False, "tts": False, "stt": False}


def test_translate_without_key_concatenates():
    with make_client(Settings()) as c:
        r = c.post("/api/translate", json={"signs": SIGNS})
    assert r.status_code == 200
    assert r.json() == {"darija": "أنا بغيت الما", "french": "moi je veux de l'eau", "source": "fallback"}


def test_translate_uses_deepseek():
    out = json.dumps({"darija": "بغيت شوية د الما", "french": "Je veux de l'eau."})
    with make_client(Settings(deepseek_api_key="k"), deepseek_reply(out)) as c:
        r = c.post("/api/translate", json={"signs": SIGNS})
    assert r.json() == {"darija": "بغيت شوية د الما", "french": "Je veux de l'eau.", "source": "llm"}


@pytest.mark.parametrize(
    "content",
    ["not json", json.dumps({"darija": "I want water", "french": "x"}), json.dumps({"french": "x"})],
)
def test_translate_rejects_bad_model_output(content):
    with make_client(Settings(deepseek_api_key="k"), deepseek_reply(content)) as c:
        r = c.post("/api/translate", json={"signs": SIGNS})
    assert r.json()["source"] == "fallback"


def test_translate_survives_provider_error():
    with make_client(Settings(deepseek_api_key="k")) as c:
        r = c.post("/api/translate", json={"signs": SIGNS})
    assert r.status_code == 200 and r.json()["source"] == "fallback"


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"signs": []},
        {"signs": [{"gloss": "bad gloss", "ar": "x", "fr": "x"}]},
        {"signs": [{"gloss": "A", "ar": "", "fr": "x"}]},
        {"signs": [SIGNS[0]] * 33},
    ],
)
def test_translate_validation(body):
    with make_client(Settings()) as c:
        r = c.post("/api/translate", json=body)
    assert r.status_code == 400
    assert r.json()["error"]["code"] == "INVALID_REQUEST"


def test_french_translation():
    out = json.dumps({"french": "Le médecin est au premier étage."})
    with make_client(Settings(deepseek_api_key="k"), deepseek_reply(out)) as c:
        r = c.post("/api/french", json={"text": "الطبيب كاين فالطابق الأول"})
    assert r.json() == {"french": "Le médecin est au premier étage."}


def test_french_without_key_or_on_error_is_null():
    with make_client(Settings()) as c:
        assert c.post("/api/french", json={"text": "سلام"}).json() == {"french": None}
    with make_client(Settings(deepseek_api_key="k")) as c:
        assert c.post("/api/french", json={"text": "سلام"}).json() == {"french": None}
    with make_client(Settings(deepseek_api_key="k"), deepseek_reply(json.dumps({"x": 1}))) as c:
        assert c.post("/api/french", json={"text": "سلام"}).json() == {"french": None}


def test_french_validation():
    with make_client(Settings()) as c:
        assert c.post("/api/french", json={"text": ""}).status_code == 400
        assert c.post("/api/french", json={"text": "x" * 601}).status_code == 400


def test_openapi_documents_every_endpoint():
    schema = create_app(Settings()).openapi()
    assert set(schema["paths"]) == {
        "/api/health",
        "/api/translate",
        "/api/french",
        "/api/speak",
        "/api/transcribe",
    }
    assert "503" in schema["paths"]["/api/speak"]["post"]["responses"]
    assert "ErrorResponse" in schema["components"]["schemas"]
