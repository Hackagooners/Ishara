"""Settings read from the environment once at startup."""

import os
from dataclasses import dataclass, field
from pathlib import Path


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, "").strip() or default


def _float(name: str, default: float) -> float:
    try:
        return float(_env(name, str(default)))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"
    deepseek_model: str = "deepseek-chat"

    # Empty URL turns local TTS off.
    tts_url: str = ""
    tts_temperature: float = 0.1

    # Empty model turns speech-to-text off.
    stt_model: str = ""
    stt_device: str = "auto"
    stt_compute_type: str = "default"
    stt_language: str = "ar"

    static_dir: Path | None = None
    allowed_origins: list[str] = field(default_factory=lambda: ["*"])

    @property
    def has_llm(self) -> bool:
        return bool(self.deepseek_api_key)

    @classmethod
    def from_env(cls) -> "Settings":
        static = _env("STATIC_DIR")
        temperature = _float("TTS_TEMPERATURE", 0.1)
        return cls(
            deepseek_api_key=_env("DEEPSEEK_API_KEY"),
            deepseek_base_url=_env("DEEPSEEK_BASE_URL", "https://api.deepseek.com").rstrip("/"),
            deepseek_model=_env("DEEPSEEK_MODEL", "deepseek-chat"),
            tts_url=_env("TTS_URL").rstrip("/"),
            tts_temperature=temperature if 0 < temperature <= 2 else 0.1,
            stt_model=_env("STT_MODEL"),
            stt_device=_env("STT_DEVICE", "auto"),
            stt_compute_type=_env("STT_COMPUTE_TYPE", "default"),
            stt_language=_env("STT_LANGUAGE", "ar"),
            static_dir=Path(static) if static else None,
            allowed_origins=[o.strip() for o in _env("ALLOWED_ORIGINS", "*").split(",") if o.strip()],
        )
