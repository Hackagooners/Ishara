"""Request and response bodies of the API (also the OpenAPI schema served at /docs)."""

from typing import Literal

from pydantic import BaseModel, Field


class Sign(BaseModel):
    gloss: str = Field(pattern=r"^[A-Z0-9_]{1,32}$", examples=["MRID"])
    ar: str = Field(min_length=1, max_length=48, description="Darija meaning", examples=["مريض"])
    fr: str = Field(min_length=1, max_length=48, description="French meaning", examples=["malade"])


class TranslateRequest(BaseModel):
    signs: list[Sign] = Field(min_length=1, max_length=32, description="Signs in the order they were made")


class TranslateResponse(BaseModel):
    darija: str = Field(
        description="One Darija sentence in Arabic script", examples=["أنا مريض، بغيت الطبيب."]
    )
    french: str = Field(examples=["Je suis malade, je veux le médecin."])
    source: Literal["llm", "fallback"] = Field(description="fallback = the meanings joined, no model")


class FrenchRequest(BaseModel):
    text: str = Field(min_length=1, max_length=600, description="A Darija transcript")


class FrenchResponse(BaseModel):
    french: str | None = Field(description="null when the translation is unavailable")


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=400)


class TranscribeResponse(BaseModel):
    text: str = Field(examples=["واخا، غادي نعطيك الدوا دابا."])
    language: str = Field(examples=["ar"])


class HealthResponse(BaseModel):
    status: Literal["ok"]
    llm: bool = Field(description="Sentence building (DeepSeek) configured")
    tts: bool = Field(description="Golha voice server ready")
    stt: bool = Field(description="Speech recognition model loaded")


class ErrorBody(BaseModel):
    code: str = Field(examples=["TTS_UNAVAILABLE"])
    message: str


class ErrorResponse(BaseModel):
    error: ErrorBody
