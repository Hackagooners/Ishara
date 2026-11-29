"""Speech-to-text with faster-whisper, loaded in the background so startup stays fast."""

import io
import logging
import threading

from .config import Settings

log = logging.getLogger("ishara.stt")


class STT:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.model = None
        self.error: str | None = None
        self._lock = threading.Lock()

    @property
    def enabled(self) -> bool:
        return bool(self.settings.stt_model)

    @property
    def ready(self) -> bool:
        return self.model is not None

    def load(self) -> None:
        if not self.enabled:
            return
        try:
            from faster_whisper import WhisperModel

            s = self.settings
            log.info("loading %s on %s", s.stt_model, s.stt_device)
            self.model = WhisperModel(s.stt_model, device=s.stt_device, compute_type=s.stt_compute_type)
            log.info("stt ready")
        except Exception as exc:
            self.error = str(exc)
            log.error("stt failed to load: %s", exc)

    def load_in_background(self) -> None:
        threading.Thread(target=self.load, daemon=True).start()

    def transcribe(self, audio: bytes, language: str | None = None) -> dict:
        if self.model is None:
            raise RuntimeError("stt not ready")
        with self._lock:  # one GPU, one job at a time
            segments, info = self.model.transcribe(
                io.BytesIO(audio),
                language=language or self.settings.stt_language,
                beam_size=5,
                vad_filter=True,
            )
            text = " ".join(seg.text.strip() for seg in segments).strip()
        return {"text": text, "language": info.language}
