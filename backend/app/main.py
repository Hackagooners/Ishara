"""Ishara API: signs → Darija text → speech, and speech → text."""

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Annotated

import httpx
from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from . import llm, tts
from .audio import wav_to_opus
from .config import Settings
from .schemas import (
    ErrorResponse,
    FrenchRequest,
    FrenchResponse,
    HealthResponse,
    SpeakRequest,
    TranscribeResponse,
    TranslateRequest,
    TranslateResponse,
)
from .stt import STT

logging.basicConfig(level=logging.INFO, format="[%(name)s] %(message)s")
# Every outgoing request (health polls, model downloads) would otherwise be logged.
for noisy in ("httpx", "httpx2", "huggingface_hub"):
    logging.getLogger(noisy).setLevel(logging.WARNING)


def error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


MAX_AUDIO_BYTES = 10 * 1024 * 1024


def create_app(
    settings: Settings | None = None,
    client: httpx.AsyncClient | None = None,
    stt: STT | None = None,
) -> FastAPI:
    settings = settings or Settings.from_env()
    stt = stt or STT(settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.client = client or httpx.AsyncClient()
        if not stt.ready:
            stt.load_in_background()
        yield
        if client is None:
            await app.state.client.aclose()

    app = FastAPI(
        title="Ishara API",
        description="Moroccan Sign Language ↔ Darija: sentences, voice and transcription.",
        version="0.3",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(RequestValidationError)
    async def on_validation(_: Request, exc: RequestValidationError):
        first = exc.errors()[0] if exc.errors() else {}
        where = ".".join(str(p) for p in first.get("loc", []) if p != "body")
        return error(400, "INVALID_REQUEST", f"{where}: {first.get('msg', 'invalid')}".strip(": "))

    @app.exception_handler(HTTPException)
    async def on_http(_: Request, exc: HTTPException):
        return error(exc.status_code, "HTTP_ERROR", str(exc.detail))

    def errors(*codes: int) -> dict:
        return {c: {"model": ErrorResponse} for c in codes}

    @app.get("/api/health", response_model=HealthResponse)
    async def health(request: Request):
        """Which parts of the server are ready."""
        return {
            "status": "ok",
            "llm": settings.has_llm,
            "tts": await tts.is_ready(settings, request.app.state.client),
            "stt": stt.ready,
        }

    @app.post("/api/translate", response_model=TranslateResponse, responses=errors(400))
    async def translate(body: TranslateRequest, request: Request):
        """Ordered signs → one natural Darija sentence and its French. Never fails on the model."""
        signs = [s.model_dump() for s in body.signs]
        return await llm.compose(signs, settings, request.app.state.client)

    @app.post("/api/french", response_model=FrenchResponse, responses=errors(400))
    async def french(body: FrenchRequest, request: Request):
        """French for a Darija transcript, so the signer can read the answer in either script."""
        return {"french": await llm.to_french(body.text.strip(), settings, request.app.state.client)}

    @app.post(
        "/api/speak",
        response_class=Response,
        responses={200: {"content": {"audio/wav": {}, "audio/webm": {}}}, **errors(400, 503)},
    )
    async def speak(body: SpeakRequest, request: Request):
        """Darija text → speech from the Golha server: Opus/WebM if the client accepts
        `audio/webm` (about 10× smaller over a slow link), otherwise one WAV."""
        try:
            audio = await tts.synthesize(body.text.strip(), settings, request.app.state.client)
        except tts.TTSError as exc:
            logging.getLogger("ishara.tts").warning("tts failed: %s", exc)
            return error(503, "TTS_UNAVAILABLE", "Speech synthesis is not available.")
        if "audio/webm" in request.headers.get("accept", ""):
            opus = await asyncio.to_thread(wav_to_opus, audio)
            if opus:
                return Response(opus, media_type="audio/webm")
        return Response(audio, media_type="audio/wav")

    @app.post("/api/transcribe", response_model=TranscribeResponse, responses=errors(400, 413, 422, 503))
    async def transcribe(
        audio: Annotated[UploadFile, File()], language: Annotated[str | None, Form()] = None
    ):
        """Speech (any format ffmpeg reads, ≤ 10 MB) → Darija text."""
        if not stt.ready:
            return error(503, "STT_UNAVAILABLE", "Speech recognition is not available.")
        data = await audio.read(MAX_AUDIO_BYTES + 1)
        if not data:
            return error(400, "INVALID_REQUEST", "audio: empty file")
        if len(data) > MAX_AUDIO_BYTES:
            return error(413, "PAYLOAD_TOO_LARGE", "audio: larger than 10 MB")
        if language not in (None, "", "ar", "fr"):
            return error(400, "INVALID_REQUEST", "language: must be ar or fr")
        try:
            return await asyncio.to_thread(stt.transcribe, data, language or None)
        except Exception as exc:
            logging.getLogger("ishara.stt").warning("transcribe failed: %s", exc)
            return error(422, "UNREADABLE_AUDIO", "Could not read the audio.")

    if settings.static_dir and settings.static_dir.is_dir():
        app.mount("/", StaticFiles(directory=settings.static_dir, html=True), name="web")

    return app


app = create_app()
